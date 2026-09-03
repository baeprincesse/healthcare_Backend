import express from "express";
import {
  createMedicalRecord,
  getPatientMedicalRecords,
  getDoctorMedicalRecords,
  getMedicalRecordById,
  getMedicalRecordForConsultation,
  downloadMedicalRecord,
} from "../controllers/MedicalRecordController.js";
import { requireAuth, requireRole } from "../config/middleware.js";

const router = express.Router();

router.post("/", requireAuth, requireRole("doctor"), createMedicalRecord);
router.get("/patient", requireAuth, requireRole("patient"), getPatientMedicalRecords);
router.get("/doctor", requireAuth, requireRole("doctor"), getDoctorMedicalRecords);
router.get("/consultation/:appointmentId", requireAuth, requireRole("doctor"), getMedicalRecordForConsultation);
router.get("/:id", requireAuth, getMedicalRecordById);
router.get("/:id/download", requireAuth, downloadMedicalRecord);

export default router;
