import express from "express";
import {
  getPendingDoctors,
  approveDoctor,
  rejectDoctor,
  getAllDoctorsWithStatus,
} from "../controllers/DoctorApprovalController.js";
import { requireAuth, requireRole } from "../config/middleware.js";

const router = express.Router();

// Super Administrator can see all pending doctors
router.get("/pending", requireAuth, requireRole("SUPER_ADMINISTRATOR"), getPendingDoctors);
router.get("/all", requireAuth, requireRole("SUPER_ADMINISTRATOR"), getAllDoctorsWithStatus);
router.patch("/:id/approve", requireAuth, requireRole("SUPER_ADMINISTRATOR", "HEAD_ADMINISTRATOR"), approveDoctor);
router.patch("/:id/reject", requireAuth, requireRole("SUPER_ADMINISTRATOR", "HEAD_ADMINISTRATOR"), rejectDoctor);

export default router;
