import express from "express";
import verifyToken from "../middlewares/authMiddleware.js";

import {
  createCheckout,
  getSubscriptionStatus,
  verifyRazorpayPayment,
} from "../controllers/paymentController.js";

import APIPATHS from "../utils/APIPATHS.js";

const router = express.Router();

router.post(APIPATHS.createPaymentCheckout, verifyToken, createCheckout);

router.get(APIPATHS.getSubscriptionStatus, verifyToken, getSubscriptionStatus);

// Razorpay payment signature verification
router.post("/v1/payments/razorpay/verify", verifyToken, verifyRazorpayPayment);

export default router;
