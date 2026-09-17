import express from "express";

import {
  getPlatformOverview,
  getAllHospitals,
  getAllUsers,
  updateUserStatus,
  getPlatformSettings,
  getPendingHospitals,
  approveHospital,
  rejectHospital,
} from "../controllers/platformAdminController.js";

import {
  requireAuth,
  requireRole,
} from "../config/middleware.js";

const router = express.Router();

router.get("/overview", requireAuth, requireRole("SUPER_ADMINISTRATOR"), getPlatformOverview);
router.get("/hospitals", requireAuth, requireRole("SUPER_ADMINISTRATOR"), getAllHospitals);
router.get("/users", requireAuth, requireRole("SUPER_ADMINISTRATOR"), getAllUsers);
router.patch("/users/:id/status", requireAuth, requireRole("SUPER_ADMINISTRATOR"), updateUserStatus);
router.get("/settings", requireAuth, requireRole("SUPER_ADMINISTRATOR"), getPlatformSettings);

// View pending hospitals
router.get(
  "/hospitals/pending",
  requireAuth,
  requireRole("SUPER_ADMINISTRATOR"),
  getPendingHospitals
);

// Approve hospital
router.put(
  "/hospitals/:id/approve",
  requireAuth,
  requireRole("SUPER_ADMINISTRATOR"),
  approveHospital
);

// Reject hospital
router.put(
  "/hospitals/:id/reject",
  requireAuth,
  requireRole("SUPER_ADMINISTRATOR"),
  rejectHospital
);

export default router;