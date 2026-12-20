# WorkSphere subscriptions: Stripe + Razorpay

## Default prices

- Pro: USD 29/month on Stripe; INR 1,999/month on Razorpay.
- Premium: USD 79/month on Stripe; INR 4,999/month on Razorpay.
- Both paid plans start with a 14-day trial. Free remains free.
- Prices are server-side constants in `src/controllers/paymentController.js`; never accept an amount from the browser.

## Backend environment

Copy the payment variables from `.env.example` into the backend environment. Keep all secrets server-side. Do not commit `.env`.

### Stripe

1. Create/use a Stripe account and enable subscriptions.
2. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`.
3. Configure a webhook endpoint at:
   `https://YOUR_API_HOST/worksphere/api/v1/payments/webhooks/stripe`
4. Subscribe to: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, and `invoice.payment_failed`.
5. For local development, forward Stripe events to the same path using Stripe CLI and copy its signing secret into `STRIPE_WEBHOOK_SECRET`.

The application creates monthly recurring Checkout line items using server-defined USD amounts and a 14-day subscription trial.

### Razorpay

1. In Razorpay Dashboard, create two monthly subscription plans: Pro INR 1,999 and Premium INR 4,999.
2. Put their plan IDs in `RAZORPAY_PRO_PLAN_ID` and `RAZORPAY_PREMIUM_PLAN_ID`.
3. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and a webhook secret of your choice in `RAZORPAY_WEBHOOK_SECRET`.
4. Configure this webhook URL:
   `https://YOUR_API_HOST/worksphere/api/v1/payments/webhooks/razorpay`
5. Subscribe to: `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.cancelled`, `subscription.halted`, `subscription.paused`, and `subscription.resumed`.

The backend schedules the Razorpay subscription start 14 days in the future. Confirm the exact mandate/authorization and trial experience in Razorpay test mode before going live; Razorpay account capabilities and payment-method rules can vary.

## Database

`src/postgresData/payments.sql` is automatically applied at server startup. It creates subscription state and webhook idempotency tables. Existing organizations and users are not dropped or rewritten.

## User flow

1. Homepage pricing buttons pass the selected plan to organization registration.
2. After OTP verification, Free goes to login. Pro/Premium registration stores the returned JWT and opens `/billing`.
3. The owner chooses Stripe or Razorpay. The backend creates checkout/subscription objects.
4. Verified webhooks update the subscription and organization plan. The frontend redirect alone never grants a paid plan.

## API

- `POST /worksphere/api/v1/payments/checkout` (Bearer token): `{ "provider": "stripe" | "razorpay", "plan": "PRO" | "PREMIUM" }`
- `GET /worksphere/api/v1/payments/subscription` (Bearer token)
- `POST /worksphere/api/v1/payments/webhooks/stripe` (provider signature)
- `POST /worksphere/api/v1/payments/webhooks/razorpay` (provider signature)

## Before production

- Use live credentials only in the deployment secret manager.
- Set webhook URLs to HTTPS and test every event in provider test mode.
- Confirm INR/USD tax treatment, invoices, cancellation/refund policy, and applicable business/legal requirements.
- Add a customer-facing cancellation/change-plan endpoint and support workflow before offering self-service cancellation. The current integration tracks cancellation webhooks but does not expose a cancellation button/API.
- Review plan enforcement in the feature controllers; this change updates `organizations.plan`, but existing feature limits must be checked separately to ensure every plan entitlement is enforced server-side.
