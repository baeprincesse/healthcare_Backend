import express from "express";
import {
  getPatientAccessRequests,
  authorizeDoctor,
  revokeDoctor,
  checkAccess,
  getAuthorizedDoctors,
  requestAccess,
  getDoctorPatients,
} from "../controllers/MedicalRecordAccessController.js";
import { requireAuth, requireRole } from "../config/middleware.js";

const router = express.Router();

router.get("/", requireAuth, getPatientAccessRequests);
router.get("/authorized-doctors", requireAuth, requireRole("patient"), getAuthorizedDoctors);
router.get("/my-patients", requireAuth, requireRole("doctor"), getDoctorPatients);
router.get("/check/:doctorId", requireAuth, checkAccess);
router.post("/request", requireAuth, requireRole("doctor"), requestAccess);
router.post("/:doctorId/authorize", requireAuth, requireRole("patient"), authorizeDoctor);
router.patch("/:doctorId/revoke", requireAuth, requireRole("patient"), revokeDoctor);

export default router;
