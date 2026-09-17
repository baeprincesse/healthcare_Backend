import express from "express";
import { getPatientProfile, updatePatientProfile } from "../controllers/PatientProfileController.js";
import { requireAuth, requirePatientCapability } from "../config/middleware.js";

const router = express.Router();
router.get("/", requireAuth, requirePatientCapability, getPatientProfile);
router.put("/", requireAuth, requirePatientCapability, updatePatientProfile);

export default router;