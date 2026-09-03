import express from "express";
import {
  getPendingDoctors,
  approveDoctor,
  rejectDoctor,
  getAllDoctorsWithStatus,
} from "../controllers/DoctorApprovalController.js";
import { requireAuth, requireRole } from "../config/middleware.js";

const router = express.Router();

router.get("/pending", requireAuth, requireRole("system_admin"), getPendingDoctors);
router.get("/all", requireAuth, requireRole("system_admin"), getAllDoctorsWithStatus);
router.patch("/:id/approve", requireAuth, requireRole("system_admin"), approveDoctor);
router.patch("/:id/reject", requireAuth, requireRole("system_admin"), rejectDoctor);

export default router;
