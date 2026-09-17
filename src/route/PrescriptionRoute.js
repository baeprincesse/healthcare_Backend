import express from "express";
import {
  getPrescriptionForAppointment,
  downloadPrescription,
  savePrescription,
} from "../controllers/PrescriptionController.js";
import { requireAuth, requireRole } from "../config/middleware.js";

const router = express.Router();

router.post("/", requireAuth, requireRole("DOCTOR"), savePrescription);
router.get("/appointment/:appointmentId", requireAuth, getPrescriptionForAppointment);
router.get("/:id/download", requireAuth, requireRole("PATIENT", "DOCTOR"), downloadPrescription);

export default router;
