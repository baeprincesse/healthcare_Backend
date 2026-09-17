import express from "express";
import {
  getPatientAccessRequests,
  getPendingAccessRequestCount,
  acceptAccessRequest,
  rejectAccessRequest,
  authorizeDoctor,
  revokeDoctor,
  checkAccess,
  getAuthorizedDoctors,
  requestAccess,
  getDoctorPatients,
  getMyAccessRequests,
} from "../controllers/MedicalRecordAccessController.js";
import { requireAuth, requireRole, requirePatientCapability } from "../config/middleware.js";

const router = express.Router();

// ------------------------------------------------------------
// Doctor side
// ------------------------------------------------------------
router.get("/my-patients", requireAuth, requireRole("DOCTOR"), getDoctorPatients);
router.get("/my-requests", requireAuth, requireRole("DOCTOR"), getMyAccessRequests);
router.post("/request", requireAuth, requireRole("DOCTOR"), requestAccess);

// ------------------------------------------------------------
// Patient side
// ------------------------------------------------------------
router.get("/requests", requireAuth, requirePatientCapability, getPatientAccessRequests);
router.get("/requests/pending-count", requireAuth, requirePatientCapability, getPendingAccessRequestCount);
router.post("/requests/:id/accept", requireAuth, requirePatientCapability, acceptAccessRequest);
router.post("/requests/:id/reject", requireAuth, requirePatientCapability, rejectAccessRequest);

router.get("/authorized-doctors", requireAuth, requirePatientCapability, getAuthorizedDoctors);
router.get("/check/:doctorId", requireAuth, requirePatientCapability, checkAccess);

// Legacy companion routes, kept so existing calls keep working.
router.post("/:doctorId/authorize", requireAuth, requirePatientCapability, authorizeDoctor);
router.patch("/:doctorId/revoke", requireAuth, requirePatientCapability, revokeDoctor);

router.get("/", requireAuth, requirePatientCapability, getPatientAccessRequests);

export default router;
