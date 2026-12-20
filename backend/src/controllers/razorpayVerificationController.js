import crypto from "node:crypto";
import pool from "../config/postgres.js";
import { handleError, handleSuccess } from "../commonFunctions/commonError.js";

export const verifyRazorpaySubscription = async (req, res) => {
  const fn = "verifyRazorpaySubscription";

  try {
    const {
      razorpay_payment_id,
      razorpay_subscription_id,
      razorpay_signature,
    } = req.body || {};

    // 1. Validate request data
    if (
      !razorpay_payment_id ||
      !razorpay_subscription_id ||
      !razorpay_signature
    ) {
      return handleError(
        res,
        400,
        "Missing Razorpay verification details",
        null,
        fn,
      );
    }

    // 2. Get Razorpay credentials
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (!keyId || !keySecret) {
      return handleError(res, 503, "Razorpay is not configured", null, fn);
    }

    // 3. Find subscription belonging to this organization
    const existing = await pool.query(
      `SELECT
         id,
         organization_id,
         plan,
         provider_subscription_id
       FROM organization_subscriptions
       WHERE organization_id = $1
         AND provider = 'razorpay'
         AND provider_subscription_id = $2
       ORDER BY created_at DESC
       LIMIT 1`,
      [req.organizationId, razorpay_subscription_id],
    );

    const subscriptionRecord = existing.rows[0];

    if (!subscriptionRecord) {
      return handleError(
        res,
        404,
        "Subscription not found for this organization",
        null,
        fn,
      );
    }

    // 4. Generate expected Razorpay subscription signature
    // Format: payment_id|subscription_id
    const generatedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(
        `${razorpay_payment_id}|${subscriptionRecord.provider_subscription_id}`,
        "utf8",
      )
      .digest("hex");

    // 5. Validate received signature format
    if (!/^[a-fA-F0-9]{64}$/.test(razorpay_signature)) {
      return handleError(
        res,
        400,
        "Invalid Razorpay payment signature format",
        null,
        fn,
      );
    }

    const receivedBuffer = Buffer.from(razorpay_signature, "hex");

    const generatedBuffer = Buffer.from(generatedSignature, "hex");

    // 6. Compare signatures safely
    const isSignatureValid =
      receivedBuffer.length === generatedBuffer.length &&
      crypto.timingSafeEqual(receivedBuffer, generatedBuffer);

    if (!isSignatureValid) {
      // Safe debugging information; never log the secret.
      console.error("Razorpay signature verification failed:", {
        paymentId: razorpay_payment_id,
        subscriptionId: razorpay_subscription_id,
        keyId,
        generatedLength: generatedSignature.length,
        receivedLength: razorpay_signature.length,
      });

      return handleError(
        res,
        400,
        "Invalid Razorpay payment signature",
        null,
        fn,
      );
    }

    // 7. Fetch actual subscription status from Razorpay
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

    const response = await fetch(
      `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(
        razorpay_subscription_id,
      )}`,
      {
        method: "GET",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
      },
    );

    const razorpaySubscription = await response.json();

    if (!response.ok) {
      throw new Error(
        razorpaySubscription.error?.description ||
          "Unable to fetch Razorpay subscription",
      );
    }

    // 8. Confirm the fetched subscription ID
    if (razorpaySubscription.id !== razorpay_subscription_id) {
      return handleError(
        res,
        400,
        "Razorpay subscription ID mismatch",
        null,
        fn,
      );
    }

    const status = razorpaySubscription.status;

    // 9. Do not activate paid access until Razorpay confirms active.
    if (status !== "active") {
      await pool.query(
        `UPDATE organization_subscriptions
         SET status = $1,
             provider_customer_id = COALESCE(
               $2,
               provider_customer_id
             ),
             updated_at = NOW()
         WHERE id = $3`,
        [
          status,
          razorpaySubscription.customer_id || null,
          subscriptionRecord.id,
        ],
      );

      return handleSuccess(
        res,
        200,
        "Payment signature verified, subscription is not active yet",
        {
          verified: true,
          activated: false,
          status,
          plan: subscriptionRecord.plan,
        },
        fn,
      );
    }

    // 10. Activate subscription only when status is active
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      await client.query(
        `UPDATE organization_subscriptions
         SET status = $1,
             provider_customer_id = COALESCE(
               $2,
               provider_customer_id
             ),
             current_period_start = COALESCE(
               CASE
                 WHEN $3::bigint IS NOT NULL
                 THEN to_timestamp($3)
               END,
               current_period_start
             ),
             current_period_end = COALESCE(
               CASE
                 WHEN $4::bigint IS NOT NULL
                 THEN to_timestamp($4)
               END,
               current_period_end
             ),
             updated_at = NOW()
         WHERE id = $5`,
        [
          status,
          razorpaySubscription.customer_id || null,
          razorpaySubscription.current_start || null,
          razorpaySubscription.current_end || null,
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

    // 11. Return success
    return handleSuccess(
      res,
      200,
      "Subscription verified successfully",
      {
        verified: true,
        activated: true,
        plan: subscriptionRecord.plan,
        status,
      },
      fn,
    );
  } catch (error) {
    console.error("Razorpay verification error:", error);

    return handleError(
      res,
      500,
      "Unable to verify Razorpay subscription",
      error,
      fn,
    );
  }
};
