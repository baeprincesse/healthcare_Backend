import express from "express";

import {
  initiatePayment,
  verifyPayment,
  getPaymentHistory,
  getPaymentReceipt,
} from "../controllers/PaymentController.js";

import { requireAuth, requirePatientCapability } from "../config/middleware.js";

const router = express.Router();

router.post("/initiate", requireAuth, requirePatientCapability, initiatePayment);

router.get(
  "/history",
  requireAuth,
  requirePatientCapability,
  getPaymentHistory
);

router.get(
  "/:id/receipt",
  requireAuth,
  requirePatientCapability,
  getPaymentReceipt
);

router.get(
  "/verify/:appointmentId",
  requireAuth,
  requirePatientCapability,
  verifyPayment
);

export default router;