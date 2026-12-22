import crypto from "node:crypto";
import pool from "../config/postgres.js";
import { handleError, handleSuccess } from "../commonFunctions/commonError.js";

const PLANS = {
  PRO: {
    stripe: { currency: "usd", amount: 2900 },
    razorpay: { currency: "INR", amount: 199900 },
  },
  PREMIUM: {
    stripe: { currency: "usd", amount: 7900 },
    razorpay: { currency: "INR", amount: 499900 },
  },
};

const log = (label, data = {}) => {
  console.log(`[PAYMENT] ${label}`, data);
};

const json = async (response) => {
  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      body.error?.description ||
        body.error?.message ||
        body.message ||
        `Payment provider returned ${response.status}`,
    );
  }

  return body;
};

const getRazorpayCredentials = () => {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!keyId || !keySecret) {
    throw new Error("Razorpay credentials are missing");
  }

  return {
    keyId,
    keySecret,
    auth: Buffer.from(`${keyId}:${keySecret}`).toString("base64"),
    mode: keyId.startsWith("rzp_test_")
      ? "TEST"
      : keyId.startsWith("rzp_live_")
        ? "LIVE"
        : "UNKNOWN",
  };
};

/**
 * Startup self-check: confirms the secret is loaded and looks sane.
 * Call this once when the server boots.
 */
export const logRazorpayConfig = () => {
  try {
    const { keyId, keySecret, mode } = getRazorpayCredentials();
    log("RAZORPAY CONFIG", {
      mode,
      keyIdPrefix: keyId.slice(0, 12) + "...",
      keyIdLength: keyId.length,
      keySecretLength: keySecret.length,
      keySecretPrefix: keySecret.slice(0, 4) + "...",
    });
  } catch (e) {
    console.error("[PAYMENT] RAZORPAY CONFIG ERROR:", e.message);
  }
};

/**
 * Verify an HMAC SHA256 signature.
 * Accepts a string or Buffer payload.
 */
const verifyHmac = (payload, secret, receivedSignature) => {
  if (!secret || !/^[a-fA-F0-9]{64}$/.test(String(receivedSignature || ""))) {
    return false;
  }

  const generated = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest();

  const received = Buffer.from(receivedSignature, "hex");

  return (
    generated.length === received.length &&
    crypto.timingSafeEqual(generated, received)
  );
};

const getRawBody = (req) => {
  if (Buffer.isBuffer(req.body)) {
    return req.body;
  }

  throw new Error(
    "Webhook route must receive the raw request body. Configure express.raw() before express.json().",
  );
};

// ======================================================
// CREATE CHECKOUT
// ======================================================

export const createCheckout = async (req, res) => {
  const fn = "createCheckout";

  try {
    const plan = String(req.body?.plan || "").toUpperCase();
    const provider = String(req.body?.provider || "").toLowerCase();

    if (!PLANS[plan]) {
      return handleError(res, 400, "Choose a valid paid plan", null, fn);
    }

    if (!["stripe", "razorpay"].includes(provider)) {
      return handleError(res, 400, "Choose Stripe or Razorpay", null, fn);
    }

    if (!req.organizationId || !req.userId) {
      return handleError(res, 401, "Unauthorized", null, fn);
    }

    log("CREATE CHECKOUT STARTED", {
      plan,
      provider,
      organizationId: req.organizationId,
      userId: req.userId,
    });

    const orgResult = await pool.query(
      `SELECT o.id, o.company_name, o.owner_email
       FROM organizations o
       JOIN organization_members om ON om.organization_id = o.id
       WHERE o.id = $1
         AND om.user_id = $2
         AND om.role = 'owner'
         AND om.status = 'active'
       LIMIT 1`,
      [req.organizationId, req.userId],
    );

    const org = orgResult.rows[0];

    if (!org) {
      return handleError(
        res,
        403,
        "Only the organization owner can manage billing",
        null,
        fn,
      );
    }

    const priorTrial = await pool.query(
      `SELECT 1
       FROM organization_subscriptions
       WHERE organization_id = $1
         AND trial_ends_at IS NOT NULL
         AND status <> 'pending'
       LIMIT 1`,
      [org.id],
    );

    const trialAvailable = priorTrial.rowCount === 0;
    const price = PLANS[plan][provider];

    const frontendUrl = (
      process.env.FRONTEND_URL || "http://localhost:5173"
    ).replace(/\/$/, "");

    // ---------------- STRIPE ----------------

    if (provider === "stripe") {
      const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();

      if (!stripeSecret || stripeSecret.includes("replace_me")) {
        return handleError(
          res,
          503,
          "Stripe is not configured on the server",
          null,
          fn,
        );
      }

      const params = new URLSearchParams({
        mode: "subscription",
        success_url: `${frontendUrl}/billing?payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${frontendUrl}/billing?payment=cancelled`,
        customer_email: org.owner_email,
        client_reference_id: String(org.id),
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": price.currency,
        "line_items[0][price_data][unit_amount]": String(price.amount),
        "line_items[0][price_data][recurring][interval]": "month",
        "line_items[0][price_data][product_data][name]": `WorkSphere ${plan}`,
        ...(trialAvailable
          ? { "subscription_data[trial_period_days]": "14" }
          : {}),
        "subscription_data[metadata][organizationId]": String(org.id),
        "subscription_data[metadata][plan]": plan,
        "metadata[organizationId]": String(org.id),
        "metadata[plan]": plan,
      });

      const stripeSession = await json(
        await fetch("https://api.stripe.com/v1/checkout/sessions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${stripeSecret}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params,
        }),
      );

      await pool.query(
        `INSERT INTO organization_subscriptions
         (organization_id, provider, plan, status, currency, amount,
          provider_checkout_id, trial_ends_at)
         VALUES ($1, 'stripe', $2, 'pending', $3, $4, $5,
          CASE WHEN $6 THEN NOW() + INTERVAL '14 days' ELSE NULL END)`,
        [
          org.id,
          plan,
          price.currency.toUpperCase(),
          price.amount,
          stripeSession.id,
          trialAvailable,
        ],
      );

      log("STRIPE CHECKOUT CREATED", {
        organizationId: org.id,
        plan,
        checkoutId: stripeSession.id,
      });

      return handleSuccess(
        res,
        200,
        "Checkout created",
        {
          provider: "stripe",
          checkoutUrl: stripeSession.url,
          checkoutId: stripeSession.id,
        },
        fn,
      );
    }

    // ---------------- RAZORPAY ----------------

    const { keyId, auth, mode } = getRazorpayCredentials();
    const planId = process.env[`RAZORPAY_${plan}_PLAN_ID`]?.trim();

    if (!planId) {
      return handleError(
        res,
        503,
        `Configure RAZORPAY_${plan}_PLAN_ID in backend environment`,
        null,
        fn,
      );
    }

    const razorpayPlan = await json(
      await fetch(
        `https://api.razorpay.com/v1/plans/${encodeURIComponent(planId)}`,
        {
          headers: { Authorization: `Basic ${auth}` },
        },
      ),
    );

    if (
      Number(razorpayPlan.item?.amount) !== price.amount ||
      razorpayPlan.item?.currency !== "INR"
    ) {
      throw new Error(
        `Razorpay ${plan} plan mismatch. Expected INR ${price.amount / 100}.`,
      );
    }

    const razorpaySubscription = await json(
      await fetch("https://api.razorpay.com/v1/subscriptions", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          plan_id: planId,
          total_count: 120,
          quantity: 1,
          customer_notify: 1,
          notes: {
            organizationId: String(org.id),
            plan,
            companyName: org.company_name,
          },
        }),
      }),
    );

    await pool.query(
      `INSERT INTO organization_subscriptions
       (organization_id, provider, plan, status, currency, amount,
        provider_subscription_id, trial_ends_at)
       VALUES ($1, 'razorpay', $2, 'pending', 'INR', $3, $4, NULL)`,
      [org.id, plan, price.amount, razorpaySubscription.id],
    );

    log("RAZORPAY SUBSCRIPTION CREATED", {
      organizationId: org.id,
      subscriptionId: razorpaySubscription.id,
      planId,
      plan,
      status: razorpaySubscription.status,
      mode,
    });

    return handleSuccess(
      res,
      200,
      "Checkout created",
      {
        provider: "razorpay",
        subscriptionId: razorpaySubscription.id,
        keyId,
      },
      fn,
    );
  } catch (error) {
    console.error("[PAYMENT] CREATE CHECKOUT FAILED", error);

    return handleError(
      res,
      500,
      "Unable to create payment checkout",
      error,
      fn,
    );
  }
};

// ======================================================
// VERIFY RAZORPAY PAYMENT
// ======================================================

export const verifyRazorpayPayment = async (req, res) => {
  const fn = "verifyRazorpayPayment";

  try {
    const paymentId = String(req.body?.razorpay_payment_id || "").trim();

    const callbackSubscriptionId = String(
      req.body?.razorpay_subscription_id || "",
    ).trim();

    const receivedSignature = String(req.body?.razorpay_signature || "").trim();

    if (!paymentId || !callbackSubscriptionId || !receivedSignature) {
      return handleError(
        res,
        400,
        "Missing Razorpay payment details",
        null,
        fn,
      );
    }

    if (!/^[a-fA-F0-9]{64}$/.test(receivedSignature)) {
      return handleError(
        res,
        400,
        "Invalid Razorpay signature format",
        null,
        fn,
      );
    }

    if (!req.organizationId) {
      return handleError(res, 401, "Unauthorized", null, fn);
    }

    const { auth, keySecret, mode, keyId } = getRazorpayCredentials();

    log("RAZORPAY VERIFICATION STARTED", {
      organizationId: req.organizationId,
      paymentId,
      callbackSubscriptionId,
      mode,
      keyIdPrefix: keyId.slice(0, 12) + "...",
      secretLength: keySecret.length,
    });

    // 1. Find the subscription belonging to this organization.
    // The database value is the authoritative subscription ID.

    const subscriptionResult = await pool.query(
      `SELECT
         id,
         organization_id,
         plan,
         provider_subscription_id,
         amount,
         currency,
         status,
         created_at
       FROM organization_subscriptions
       WHERE organization_id = $1
         AND provider = 'razorpay'
         AND provider_subscription_id = $2
       ORDER BY created_at DESC
       LIMIT 1`,
      [req.organizationId, callbackSubscriptionId],
    );

    const subscriptionRecord = subscriptionResult.rows[0];

    if (!subscriptionRecord) {
      return handleError(
        res,
        404,
        "Subscription not found for this organization",
        null,
        fn,
      );
    }

    const storedSubscriptionId = String(
      subscriptionRecord.provider_subscription_id,
    );

    if (storedSubscriptionId !== callbackSubscriptionId) {
      return handleError(
        res,
        400,
        "Subscription ID does not match our records",
        null,
        fn,
      );
    }

    // 2. Verify using the subscription ID stored in our database.
    // Razorpay subscription signature:
    // HMAC-SHA256(payment_id + "|" + subscription_id, key_secret)

    const signaturePayload = `${paymentId}|${storedSubscriptionId}`;

    const signatureValid = verifyHmac(
      signaturePayload,
      keySecret,
      receivedSignature,
    );

    // TEMP DIAGNOSTIC: compute the expected signature and log first 8 chars.
    // Remove this block once verification passes.
    if (!signatureValid) {
      const expected = crypto
        .createHmac("sha256", keySecret)
        .update(signaturePayload)
        .digest("hex");
      log("RAZORPAY SIGNATURE DIAGNOSTIC", {
        payload: signaturePayload,
        expectedPrefix: expected.slice(0, 8),
        receivedPrefix: receivedSignature.slice(0, 8),
        secretLength: keySecret.length,
        secretPrefix: keySecret.slice(0, 4) + "...",
        keyIdPrefix: keyId.slice(0, 12) + "...",
      });
    }

    log("RAZORPAY SIGNATURE RESULT", {
      signatureValid,
      paymentIdLength: paymentId.length,
      subscriptionIdLength: storedSubscriptionId.length,
      mode,
    });

    if (!signatureValid) {
      return handleError(
        res,
        400,
        "Invalid Razorpay payment signature. Confirm RAZORPAY_KEY_SECRET matches RAZORPAY_KEY_ID and belongs to the same Razorpay account that created this subscription.",
        null,
        fn,
      );
    }

    // 3. Fetch payment from Razorpay.

    const paymentData = await json(
      await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
        {
          headers: {
            Authorization: `Basic ${auth}`,
          },
        },
      ),
    );

    if (paymentData.id !== paymentId) {
      return handleError(res, 400, "Razorpay payment ID mismatch", null, fn);
    }

    if (
      paymentData.subscription_id &&
      paymentData.subscription_id !== storedSubscriptionId
    ) {
      return handleError(
        res,
        400,
        "Payment does not belong to this subscription",
        null,
        fn,
      );
    }

    log("RAZORPAY PAYMENT DETAILS", {
      paymentId: paymentData.id,
      status: paymentData.status,
      amount: paymentData.amount,
      currency: paymentData.currency,
      method: paymentData.method,
      subscriptionId: paymentData.subscription_id || null,
    });

    if (paymentData.status !== "captured") {
      return handleError(
        res,
        400,
        `Payment is not captured. Current status: ${paymentData.status}`,
        null,
        fn,
      );
    }

    if (
      Number(paymentData.amount) !== Number(subscriptionRecord.amount) ||
      paymentData.currency !== subscriptionRecord.currency
    ) {
      return handleError(
        res,
        400,
        "Payment amount or currency does not match the subscription",
        null,
        fn,
      );
    }

    // 4. Fetch subscription from Razorpay.

    const razorpaySubscription = await json(
      await fetch(
        `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(
          storedSubscriptionId,
        )}`,
        {
          headers: {
            Authorization: `Basic ${auth}`,
          },
        },
      ),
    );

    if (razorpaySubscription.id !== storedSubscriptionId) {
      return handleError(
        res,
        400,
        "Razorpay subscription ID mismatch",
        null,
        fn,
      );
    }

    const expectedPlanId =
      process.env[`RAZORPAY_${subscriptionRecord.plan}_PLAN_ID`]?.trim();

    if (expectedPlanId && razorpaySubscription.plan_id !== expectedPlanId) {
      return handleError(
        res,
        400,
        "Razorpay subscription plan does not match the selected plan",
        null,
        fn,
      );
    }

    log("RAZORPAY SUBSCRIPTION STATUS", {
      subscriptionId: razorpaySubscription.id,
      status: razorpaySubscription.status,
      planId: razorpaySubscription.plan_id,
      customerIdPresent: Boolean(razorpaySubscription.customer_id),
    });

    // 5. A successful checkout verification does not necessarily mean
    // the recurring subscription is already active.

    if (razorpaySubscription.status !== "active") {
      await pool.query(
        `UPDATE organization_subscriptions
         SET status = $1,
             provider_customer_id = COALESCE($2, provider_customer_id),
             updated_at = NOW()
         WHERE id = $3`,
        [
          razorpaySubscription.status || "pending",
          razorpaySubscription.customer_id || null,
          subscriptionRecord.id,
        ],
      );

      return handleSuccess(
        res,
        200,
        "Payment verified. Waiting for subscription activation.",
        {
          verified: true,
          activated: false,
          subscriptionStatus: razorpaySubscription.status,
          plan: subscriptionRecord.plan,
        },
        fn,
      );
    }

    // 6. Activate subscription atomically.

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      await client.query(
        `UPDATE organization_subscriptions
         SET status = 'active',
             provider_customer_id = COALESCE($1, provider_customer_id),
             current_period_start = COALESCE($2, current_period_start),
             current_period_end = COALESCE($3, current_period_end),
             updated_at = NOW()
         WHERE id = $4`,
        [
          razorpaySubscription.customer_id || null,
          razorpaySubscription.current_start
            ? new Date(razorpaySubscription.current_start * 1000)
            : null,
          razorpaySubscription.current_end
            ? new Date(razorpaySubscription.current_end * 1000)
            : null,
          subscriptionRecord.id,
        ],
      );

      await client.query(
        `UPDATE organizations
         SET plan = $1,
             updated_at = NOW()
         WHERE id = $2`,
        [subscriptionRecord.plan, req.organizationId],
      );

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    log("RAZORPAY SUBSCRIPTION ACTIVATED", {
      organizationId: req.organizationId,
      subscriptionId: storedSubscriptionId,
      plan: subscriptionRecord.plan,
    });

    return handleSuccess(
      res,
      200,
      "Razorpay payment verified and subscription activated",
      {
        verified: true,
        activated: true,
        plan: subscriptionRecord.plan,
        subscriptionStatus: razorpaySubscription.status,
      },
      fn,
    );
  } catch (error) {
    console.error("[PAYMENT] RAZORPAY VERIFICATION FAILED", error);

    return handleError(
      res,
      500,
      "Unable to verify Razorpay payment",
      error,
      fn,
    );
  }
};

// ======================================================
// GET SUBSCRIPTION STATUS
// ======================================================

export const getSubscriptionStatus = async (req, res) => {
  const fn = "getSubscriptionStatus";

  try {
    const result = await pool.query(
      `SELECT
         plan,
         status,
         provider,
         currency,
         amount,
         current_period_start,
         current_period_end,
         trial_ends_at,
         cancel_at_period_end,
         created_at
       FROM organization_subscriptions
       WHERE organization_id = $1
       ORDER BY created_at DESC
       LIMIT 1`,
      [req.organizationId],
    );

    const org = await pool.query(
      "SELECT plan FROM organizations WHERE id = $1",
      [req.organizationId],
    );

    return handleSuccess(
      res,
      200,
      "Subscription status fetched",
      {
        currentPlan: org.rows[0]?.plan || "FREE",
        subscription: result.rows[0] || null,
      },
      fn,
    );
  } catch (error) {
    console.error("[PAYMENT] GET SUBSCRIPTION STATUS FAILED", error);

    return handleError(
      res,
      500,
      "Unable to fetch subscription status",
      error,
      fn,
    );
  }
};

// ======================================================
// SHARED SUBSCRIPTION ACTIVATION
// ======================================================

const activateSubscription = async ({
  organizationId,
  plan,
  provider,
  subscriptionId,
  customerId,
  periodStart,
  periodEnd,
  trialEnd,
  status = "active",
}) => {
  if (!organizationId || !PLANS[plan]) {
    log("SUBSCRIPTION ACTIVATION SKIPPED", {
      organizationId,
      plan,
      provider,
    });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const updateResult = await client.query(
      `UPDATE organization_subscriptions
       SET status = $1,
           provider_subscription_id = COALESCE($2, provider_subscription_id),
           provider_customer_id = COALESCE($3, provider_customer_id),
           current_period_start = COALESCE($4, current_period_start),
           current_period_end = COALESCE($5, current_period_end),
           trial_ends_at = COALESCE($6, trial_ends_at),
           updated_at = NOW()
       WHERE id = (
         SELECT id
         FROM organization_subscriptions
         WHERE organization_id = $7
           AND provider = $8
           AND plan = $9
           AND (
             provider_subscription_id = $2
             OR provider_subscription_id IS NULL
           )
         ORDER BY created_at DESC
         LIMIT 1
       )`,
      [
        status,
        subscriptionId || null,
        customerId || null,
        periodStart ? new Date(periodStart * 1000) : null,
        periodEnd ? new Date(periodEnd * 1000) : null,
        trialEnd ? new Date(trialEnd * 1000) : null,
        organizationId,
        provider,
        plan,
      ],
    );

    log("SUBSCRIPTION DATABASE UPDATE", {
      organizationId,
      provider,
      plan,
      subscriptionId,
      status,
      rowsUpdated: updateResult.rowCount,
    });

    if (["active", "trialing"].includes(status)) {
      await client.query(
        `UPDATE organizations
         SET plan = $1, updated_at = NOW()
         WHERE id = $2`,
        [plan, organizationId],
      );
    }

    if (
      ["canceled", "cancelled", "unpaid", "past_due", "halted"].includes(status)
    ) {
      await client.query(
        `UPDATE organizations
         SET plan = 'FREE', updated_at = NOW()
         WHERE id = $1`,
        [organizationId],
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

// ======================================================
// STRIPE WEBHOOK
// ======================================================

export const stripeWebhook = async (req, res) => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!secret || secret.includes("replace_me")) {
    return res.status(503).send("Stripe webhook is not configured");
  }

  let rawBody;

  try {
    rawBody = getRawBody(req);
  } catch (error) {
    console.error("[PAYMENT] STRIPE WEBHOOK BODY ERROR", error.message);
    return res.status(400).send("Raw webhook body is required");
  }

  const signatureHeader = req.headers["stripe-signature"];

  if (!signatureHeader) {
    return res.status(400).send("Missing Stripe signature");
  }

  const signatureParts = String(signatureHeader)
    .split(",")
    .map((part) => part.trim());

  const timestampPart = signatureParts.find((part) => part.startsWith("t="));

  const v1Signatures = signatureParts
    .filter((part) => part.startsWith("v1="))
    .map((part) => part.slice(3));

  const timestamp = timestampPart?.slice(2);

  if (
    !timestamp ||
    !Number.isFinite(Number(timestamp)) ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) >= 300
  ) {
    return res.status(400).send("Invalid Stripe timestamp");
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(Buffer.concat([Buffer.from(`${timestamp}.`, "utf8"), rawBody]))
    .digest();

  const valid = v1Signatures.some((signature) => {
    if (!/^[a-fA-F0-9]{64}$/.test(signature)) {
      return false;
    }

    const received = Buffer.from(signature, "hex");

    return (
      expected.length === received.length &&
      crypto.timingSafeEqual(expected, received)
    );
  });

  if (!valid) {
    return res.status(400).send("Invalid Stripe signature");
  }

  let event;

  try {
    event = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return res.status(400).send("Invalid webhook payload");
  }

  try {
    const seen = await pool.query(
      `SELECT 1
       FROM payment_webhook_events
       WHERE provider = $1 AND event_id = $2`,
      ["stripe", event.id],
    );

    if (seen.rowCount) {
      return res.json({ received: true, duplicate: true });
    }

    const object = event.data?.object || {};
    const metadata = object.metadata || {};

    const orgId = metadata.organizationId || object.client_reference_id;
    const plan = String(metadata.plan || "").toUpperCase();

    if (event.type === "checkout.session.completed" && object.subscription) {
      const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();

      if (!stripeSecret || stripeSecret.includes("replace_me")) {
        throw new Error("Stripe API secret is not configured");
      }

      const stripeSubscription = await json(
        await fetch(
          `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(
            object.subscription,
          )}`,
          {
            headers: {
              Authorization: `Bearer ${stripeSecret}`,
            },
          },
        ),
      );

      const subscriptionMetadata = stripeSubscription.metadata || metadata;

      await activateSubscription({
        organizationId: subscriptionMetadata.organizationId || orgId,
        plan: String(subscriptionMetadata.plan || plan).toUpperCase(),
        provider: "stripe",
        subscriptionId: stripeSubscription.id,
        customerId: object.customer,
        periodStart: stripeSubscription.current_period_start,
        periodEnd: stripeSubscription.current_period_end,
        trialEnd: stripeSubscription.trial_end,
        status: stripeSubscription.status,
      });
    } else if (event.type.startsWith("customer.subscription.")) {
      await activateSubscription({
        organizationId: orgId,
        plan,
        provider: "stripe",
        subscriptionId: object.id,
        customerId: object.customer,
        periodStart: object.current_period_start,
        periodEnd: object.current_period_end,
        trialEnd: object.trial_end,
        status: object.status,
      });
    } else if (event.type === "invoice.payment_failed") {
      await pool.query(
        `UPDATE organization_subscriptions
         SET status = 'past_due', updated_at = NOW()
         WHERE provider = 'stripe'
           AND provider_subscription_id = $1`,
        [object.subscription],
      );
    }

    await pool.query(
      `INSERT INTO payment_webhook_events(provider, event_id, event_type)
       VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING`,
      ["stripe", event.id, event.type],
    );

    return res.json({ received: true });
  } catch (error) {
    console.error("[PAYMENT] STRIPE WEBHOOK FAILED", error);
    return res.status(500).send("Webhook processing failed");
  }
};

// ======================================================
// RAZORPAY WEBHOOK
// ======================================================

export const razorpayWebhook = async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();

  if (!secret) {
    return res.status(503).send("Razorpay webhook is not configured");
  }

  let rawBody;

  try {
    rawBody = getRawBody(req);
  } catch (error) {
    console.error("[PAYMENT] RAZORPAY WEBHOOK BODY ERROR", error.message);
    return res.status(400).send("Raw webhook body is required");
  }

  const signature = req.headers["x-razorpay-signature"] || "";

  const valid = verifyHmac(rawBody, secret, signature);

  if (!valid) {
    return res.status(400).send("Invalid Razorpay signature");
  }

  let event;

  try {
    event = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return res.status(400).send("Invalid webhook payload");
  }

  try {
    const eventId =
      req.headers["x-razorpay-event-id"] ||
      `${event.event}:${
        event.payload?.subscription?.entity?.id || event.created_at
      }`;

    const seen = await pool.query(
      `SELECT 1
       FROM payment_webhook_events
       WHERE provider = $1 AND event_id = $2`,
      ["razorpay", String(eventId)],
    );

    if (seen.rowCount) {
      return res.json({ received: true, duplicate: true });
    }

    const subscription = event.payload?.subscription?.entity;

    if (subscription) {
      const organizationId = subscription.notes?.organizationId;
      const plan = String(subscription.notes?.plan || "").toUpperCase();

      const statusMap = {
        "subscription.activated": "active",
        "subscription.authenticated": "authenticated",
        "subscription.charged": "active",
        "subscription.cancelled": "cancelled",
        "subscription.halted": "halted",
        "subscription.paused": "paused",
        "subscription.resumed": "active",
      };

      const status = statusMap[event.event];

      log("RAZORPAY WEBHOOK EVENT", {
        event: event.event,
        subscriptionId: subscription.id,
        organizationId,
        plan,
        status,
      });

      if (status) {
        await activateSubscription({
          organizationId,
          plan,
          provider: "razorpay",
          subscriptionId: subscription.id,
          customerId: subscription.customer_id,
          periodStart: subscription.current_start,
          periodEnd: subscription.current_end,
          status,
        });
      }
    }

    await pool.query(
      `INSERT INTO payment_webhook_events(provider, event_id, event_type)
       VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING`,
      ["razorpay", String(eventId), event.event],
    );

    return res.json({ received: true });
  } catch (error) {
    console.error("[PAYMENT] RAZORPAY WEBHOOK FAILED", error);
    return res.status(500).send("Webhook processing failed");
  }
};
