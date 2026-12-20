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
  console.log(`[PAYMENT DEBUG] ${label}`, data);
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

// ======================================================
// CREATE CHECKOUT
// ======================================================

export const createCheckout = async (req, res) => {
  const fn = "createCheckout";

  try {
    const plan = String(req.body.plan || "").toUpperCase();
    const provider = String(req.body.provider || "").toLowerCase();

    log("CREATE CHECKOUT STARTED", {
      plan,
      provider,
      organizationId: req.organizationId,
      userId: req.userId,
    });

    if (!PLANS[plan]) {
      return handleError(res, 400, "Choose a valid paid plan", null, fn);
    }

    if (!["stripe", "razorpay"].includes(provider)) {
      return handleError(res, 400, "Choose Stripe or Razorpay", null, fn);
    }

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

    let providerSession;

    // ---------------- STRIPE ----------------

    if (provider === "stripe") {
      const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim();

      if (!stripeSecret) {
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
        client_reference_id: org.id,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": price.currency,
        "line_items[0][price_data][unit_amount]": String(price.amount),
        "line_items[0][price_data][recurring][interval]": "month",
        "line_items[0][price_data][product_data][name]": `WorkSphere ${plan}`,
        ...(trialAvailable
          ? { "subscription_data[trial_period_days]": "14" }
          : {}),
        "subscription_data[metadata][organizationId]": org.id,
        "subscription_data[metadata][plan]": plan,
        "metadata[organizationId]": org.id,
        "metadata[plan]": plan,
      });

      providerSession = await json(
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
          providerSession.id,
          trialAvailable,
        ],
      );

      log("STRIPE CHECKOUT CREATED", {
        organizationId: org.id,
        plan,
        checkoutId: providerSession.id,
      });
    }

    // ---------------- RAZORPAY ----------------
    else {
      const keyId = process.env.RAZORPAY_KEY_ID?.trim();
      const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

      if (!keyId || !keySecret) {
        return handleError(
          res,
          503,
          "Razorpay is not configured on the server",
          null,
          fn,
        );
      }

      const planId = process.env[`RAZORPAY_${plan}_PLAN_ID`]?.trim();

      if (!planId) {
        return handleError(
          res,
          503,
          `Configure RAZORPAY_${plan}_PLAN_ID in the backend environment`,
          null,
          fn,
        );
      }

      log("RAZORPAY CREDENTIAL CONFIGURATION", {
        keyId,
        secretLoaded: Boolean(keySecret),
        secretLength: keySecret.length,
        planId,
        plan,
        expectedAmount: price.amount,
      });

      const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

      // Fetch and validate Razorpay plan.
      const razorpayPlan = await json(
        await fetch(`https://api.razorpay.com/v1/plans/${planId}`, {
          headers: {
            Authorization: `Basic ${auth}`,
          },
        }),
      );

      log("RAZORPAY PLAN RESPONSE", {
        planId: razorpayPlan.id,
        amount: razorpayPlan.item?.amount,
        currency: razorpayPlan.item?.currency,
        expectedAmount: price.amount,
      });

      if (
        Number(razorpayPlan.item?.amount) !== price.amount ||
        razorpayPlan.item?.currency !== "INR"
      ) {
        throw new Error(
          `Razorpay ${plan} plan mismatch. Expected INR ${
            price.amount / 100
          }, received INR ${(Number(razorpayPlan.item?.amount) || 0) / 100}.`,
        );
      }

      // Create subscription.
      providerSession = await json(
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
              organizationId: org.id,
              plan,
              companyName: org.company_name,
            },
          }),
        }),
      );

      log("RAZORPAY SUBSCRIPTION CREATED", {
        organizationId: org.id,
        subscriptionId: providerSession.id,
        planId,
        plan,
        status: providerSession.status,
        keyId,
      });

      const insertResult = await pool.query(
        `INSERT INTO organization_subscriptions
         (organization_id, provider, plan, status, currency, amount,
          provider_subscription_id, trial_ends_at)
         VALUES ($1, 'razorpay', $2, 'pending', 'INR', $3, $4, NULL)
         RETURNING id, organization_id, provider_subscription_id, plan, amount`,
        [org.id, plan, price.amount, providerSession.id],
      );

      log("RAZORPAY SUBSCRIPTION SAVED IN DATABASE", {
        ...insertResult.rows[0],
      });
    }

    return handleSuccess(
      res,
      200,
      "Checkout created",
      provider === "stripe"
        ? {
            provider,
            checkoutUrl: providerSession.url,
            checkoutId: providerSession.id,
          }
        : {
            provider,
            subscriptionId: providerSession.id,
            keyId: process.env.RAZORPAY_KEY_ID?.trim(),
          },
      fn,
    );
  } catch (error) {
    console.error("[PAYMENT DEBUG] CREATE CHECKOUT FAILED", error);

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
    const {
      razorpay_payment_id,
      razorpay_subscription_id,
      razorpay_signature,
    } = req.body || {};

    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    log("RAZORPAY VERIFICATION STARTED", {
      organizationId: req.organizationId,
      userId: req.userId,
      paymentId: razorpay_payment_id,
      checkoutSubscriptionId: razorpay_subscription_id,
      signatureReceived: Boolean(razorpay_signature),
      signatureLength: razorpay_signature?.length,
      keyId,
      secretLoaded: Boolean(keySecret),
      secretLength: keySecret?.length,
    });

    // 1. Validate request data
    if (
      !razorpay_payment_id ||
      !razorpay_subscription_id ||
      !razorpay_signature
    ) {
      return handleError(
        res,
        400,
        "Missing Razorpay payment details",
        null,
        fn,
      );
    }

    // 2. Validate credentials
    if (!keyId || !keySecret) {
      return handleError(
        res,
        503,
        "Razorpay credentials are missing",
        null,
        fn,
      );
    }

    // 3. Validate signature format before any crypto work
    if (!/^[a-fA-F0-9]{64}$/.test(razorpay_signature)) {
      log("INVALID SIGNATURE FORMAT", {
        receivedLength: razorpay_signature.length,
      });

      return handleError(
        res,
        400,
        "Invalid Razorpay signature format",
        null,
        fn,
      );
    }

    // 4. Find the subscription in our database.
    //    Never trust the client-provided subscription ID without this lookup.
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
      [req.organizationId, razorpay_subscription_id],
    );

    const subscriptionRecord = subscriptionResult.rows[0];

    log("DATABASE SUBSCRIPTION LOOKUP", {
      found: Boolean(subscriptionRecord),
      rowCount: subscriptionResult.rowCount,
      organizationId: req.organizationId,
      checkoutSubscriptionId: razorpay_subscription_id,
      databaseSubscriptionId: subscriptionRecord?.provider_subscription_id,
      databasePlan: subscriptionRecord?.plan,
      databaseAmount: subscriptionRecord?.amount,
      databaseCurrency: subscriptionRecord?.currency,
      databaseStatus: subscriptionRecord?.status,
      databaseRowId: subscriptionRecord?.id,
    });

    if (!subscriptionRecord) {
      return handleError(
        res,
        404,
        "Subscription not found for this organization",
        null,
        fn,
      );
    }

    // 5. CRITICAL: Razorpay signs the payload using the subscription ID
    //    that was created on their side. We MUST use the DB-stored
    //    provider_subscription_id (not the client value) to build the
    //    HMAC payload, and they must match.
    if (
      String(razorpay_subscription_id) !==
      String(subscriptionRecord.provider_subscription_id)
    ) {
      log("SUBSCRIPTION ID MISMATCH", {
        checkoutSubscriptionId: razorpay_subscription_id,
        databaseSubscriptionId: subscriptionRecord.provider_subscription_id,
      });

      return handleError(
        res,
        400,
        "Subscription ID mismatch between checkout and database",
        null,
        fn,
      );
    }

    // 6. Generate expected HMAC signature.
    //    Format: payment_id|subscription_id
    const signaturePayload = `${razorpay_payment_id}|${subscriptionRecord.provider_subscription_id}`;

    const generatedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(signaturePayload, "utf8")
      .digest("hex");

    const receivedBuffer = Buffer.from(razorpay_signature, "hex");
    const generatedBuffer = Buffer.from(generatedSignature, "hex");

    const signaturesMatch =
      receivedBuffer.length === generatedBuffer.length &&
      crypto.timingSafeEqual(receivedBuffer, generatedBuffer);

    log("RAZORPAY HMAC VERIFICATION RESULT", {
      paymentId: razorpay_payment_id,
      databaseSubscriptionId: subscriptionRecord.provider_subscription_id,
      checkoutSubscriptionId: razorpay_subscription_id,
      signaturePayload,
      generatedSignatureLength: generatedSignature.length,
      receivedSignatureLength: razorpay_signature.length,
      signaturesMatch,
      generatedSignaturePrefix: generatedSignature.slice(0, 8),
      receivedSignaturePrefix: razorpay_signature.slice(0, 8),
      generatedSignatureSuffix: generatedSignature.slice(-8),
      receivedSignatureSuffix: razorpay_signature.slice(-8),
      keyId,
      secretLength: keySecret.length,
    });

    if (!signaturesMatch) {
      console.error("[PAYMENT DEBUG] RAZORPAY SIGNATURE MISMATCH", {
        paymentId: razorpay_payment_id,
        checkoutSubscriptionId: razorpay_subscription_id,
        databaseSubscriptionId: subscriptionRecord.provider_subscription_id,
        keyId,
        secretLength: keySecret.length,
      });

      return handleError(
        res,
        400,
        "Invalid Razorpay payment signature",
        null,
        fn,
      );
    }

    log("RAZORPAY SIGNATURE VERIFIED SUCCESSFULLY");

    // 7. Fetch subscription from Razorpay to confirm status.
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    const razorpaySubscription = await json(
      await fetch(
        `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(
          subscriptionRecord.provider_subscription_id,
        )}`,
        {
          headers: {
            Authorization: `Basic ${auth}`,
          },
        },
      ),
    );

    log("RAZORPAY SUBSCRIPTION API RESPONSE", {
      id: razorpaySubscription.id,
      status: razorpaySubscription.status,
      planId: razorpaySubscription.plan_id,
      customerId: razorpaySubscription.customer_id,
      currentStart: razorpaySubscription.current_start,
      currentEnd: razorpaySubscription.current_end,
      authAttempts: razorpaySubscription.auth_attempts,
    });

    if (
      razorpaySubscription.id !== subscriptionRecord.provider_subscription_id
    ) {
      return handleError(
        res,
        400,
        "Razorpay subscription ID mismatch",
        null,
        fn,
      );
    }

    // 8. Only activate when Razorpay reports the subscription as active.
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

      log("RAZORPAY PAYMENT VERIFIED BUT SUBSCRIPTION NOT ACTIVE", {
        subscriptionId: razorpaySubscription.id,
        status: razorpaySubscription.status,
        organizationId: req.organizationId,
      });

      return handleSuccess(
        res,
        200,
        "Payment signature verified. Subscription is not active yet.",
        {
          verified: true,
          activated: false,
          subscriptionStatus: razorpaySubscription.status,
          plan: subscriptionRecord.plan,
        },
        fn,
      );
    }

    // 9. Activate subscription and organization plan transactionally.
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
         SET plan = $1, updated_at = NOW()
         WHERE id = $2`,
        [subscriptionRecord.plan, req.organizationId],
      );

      await client.query("COMMIT");

      log("RAZORPAY SUBSCRIPTION ACTIVATED", {
        organizationId: req.organizationId,
        plan: subscriptionRecord.plan,
        subscriptionId: razorpaySubscription.id,
      });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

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
    console.error("[PAYMENT DEBUG] RAZORPAY VERIFICATION FAILED", error);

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
    console.error("[PAYMENT DEBUG] GET SUBSCRIPTION STATUS FAILED", error);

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
// ACTIVATE SUBSCRIPTION - SHARED BY WEBHOOKS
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

  await client.query("BEGIN");

  try {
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
           AND (provider_subscription_id = $2 OR provider_subscription_id IS NULL)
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

    if (["active", "trialing", "authenticated"].includes(status)) {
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
        "UPDATE organizations SET plan = 'FREE', updated_at = NOW() WHERE id = $1",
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

  if (!secret) {
    return res.status(503).send("Stripe webhook is not configured");
  }

  // NOTE: This requires express.raw({ type: "application/json" }) on the route
  // so that req.body is a Buffer.
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(req.body || "");

  const signature = req.headers["stripe-signature"] || "";

  const parts = Object.fromEntries(
    signature.split(",").map((part) => {
      const idx = part.indexOf("=");
      return [part.slice(0, idx), part.slice(idx + 1)];
    }),
  );

  const timestamp = parts.t;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody.toString()}`)
    .digest("hex");

  const valid =
    timestamp &&
    Math.abs(Date.now() / 1000 - Number(timestamp)) < 300 &&
    (parts.v1 || "")
      .split(" ")
      .some(
        (sig) =>
          sig.length === expected.length &&
          crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)),
      );

  if (!valid) {
    return res.status(400).send("Invalid Stripe signature");
  }

  const event = JSON.parse(rawBody.toString());

  try {
    const seen = await pool.query(
      "SELECT 1 FROM payment_webhook_events WHERE provider = $1 AND event_id = $2",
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
      const stripeSubscription = await json(
        await fetch(
          `https://api.stripe.com/v1/subscriptions/${object.subscription}`,
          {
            headers: {
              Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY?.trim()}`,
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
         WHERE provider = 'stripe' AND provider_subscription_id = $1`,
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
    console.error("[PAYMENT DEBUG] STRIPE WEBHOOK FAILED", error);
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

  // NOTE: This requires express.raw({ type: "application/json" }) on the route
  // so that req.body is a Buffer.
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(req.body || "");

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const signature = req.headers["x-razorpay-signature"] || "";

  if (
    signature.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  ) {
    return res.status(400).send("Invalid Razorpay signature");
  }

  const event = JSON.parse(rawBody.toString());

  try {
    const eventId =
      req.headers["x-razorpay-event-id"] ||
      `${event.event}:${event.payload?.subscription?.entity?.id || event.created_at}`;

    const seen = await pool.query(
      "SELECT 1 FROM payment_webhook_events WHERE provider = $1 AND event_id = $2",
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
    console.error("[PAYMENT DEBUG] RAZORPAY WEBHOOK FAILED", error);
    return res.status(500).send("Webhook processing failed");
  }
};
