import express from "express";
import { analyzePatient, chatWithPatient, getPatientIaAnalyses } from "../controllers/aiController.js";
import { requireAuth, requireApprovedDoctor, requireRole, requirePatientCapability } from "../config/middleware.js";

const router = express.Router();

router.post(
  "/analyze-patient/:patientId",
  requireAuth,
  requireApprovedDoctor,
  analyzePatient
);

router.post("/patient/chat", requireAuth, requirePatientCapability, chatWithPatient);
router.get("/patient/history", requireAuth, requirePatientCapability, getPatientIaAnalyses);

export default router;