import express from "express";

import {
  initiatePayment,
  verifyPayment,
} from "../controllers/PaymentController.js";

import { requireAuth } from "../config/middleware.js";

const router = express.Router();

router.post("/initiate", requireAuth, initiatePayment);

router.get(
  "/verify/:appointmentId",
  requireAuth,
  verifyPayment
);

export default router;