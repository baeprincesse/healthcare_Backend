import express from "express";
import {
  createMedicalRecord,
  updateMedicalRecord,
  getPatientMedicalRecords,
  getDoctorMedicalRecords,
  getMedicalRecordById,
  getMedicalRecordForConsultation,
  downloadMedicalRecord,
  uploadPatientMedicalDocument,
} from "../controllers/MedicalRecordController.js";
import { requireAuth, requireRole, requirePatientCapability } from "../config/middleware.js";
import { uploadMedicalRecordDocument } from "../config/upload.js";

const router = express.Router();

router.post("/", requireAuth, requireRole("DOCTOR"), createMedicalRecord);
router.put("/:id", requireAuth, requireRole("DOCTOR"), updateMedicalRecord);
router.post(
  "/upload",
  requireAuth,
  requirePatientCapability,
  uploadMedicalRecordDocument.single("document"),
  uploadPatientMedicalDocument
);
router.get("/my-records", requireAuth, requirePatientCapability, getPatientMedicalRecords);
router.get("/patient", requireAuth, requirePatientCapability, getPatientMedicalRecords);
router.get("/doctor", requireAuth, requireRole("DOCTOR"), getDoctorMedicalRecords);
router.get("/consultation/:appointmentId", requireAuth, requireRole("DOCTOR"), getMedicalRecordForConsultation);
router.get("/:id/download", requireAuth, requirePatientCapability, downloadMedicalRecord);
router.get("/:id", requireAuth, getMedicalRecordById);

export default router;
