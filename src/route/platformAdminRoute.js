import express from "express";

import {
  getPendingHospitals,
  approveHospital,
  rejectHospital,
} from "../controllers/platformAdminController.js";

import {
  requireAuth,
  requireRole,
} from "../config/middleware.js";

const router = express.Router();

// View pending hospitals
router.get(
  "/hospitals/pending",
  requireAuth,
  requireRole("system_admin"),
  getPendingHospitals
);

// Approve hospital
router.put(
  "/hospitals/:id/approve",
  requireAuth,
  requireRole("system_admin"),
  approveHospital
);

// Reject hospital
router.put(
  "/hospitals/:id/reject",
  requireAuth,
  requireRole("system_admin"),
  rejectHospital
);

export default router;