// import express from "express";

// import {
//   getPendingHospitals,
//   approveHospital,
//   rejectHospital,
// } from "../controllers/adminHospitalController.js";

// import {
//   requireAuth,
//   requireRole,
// } from "../config/middleware.js";

// const router = express.Router();


// // Get pending hospitals
// router.get(
//   "/pending",
//   requireAuth,
//   requireRole("admin"),
//   getPendingHospitals
// );


// // Approve hospital
// router.put(
//   "/:id/approve",
//   requireAuth,
//   requireRole("admin"),
//   approveHospital
// );


// // Reject hospital
// router.put(
//   "/:id/reject",
//   requireAuth,
//   requireRole("admin"),
//   rejectHospital
// );


// export default router;

import express from "express";

import {
  getPendingHospitals,
  approveHospital,
  rejectHospital,
} from "../controllers/adminHospitalController.js";

import {
  requireAuth,
  requireRole,
} from "../config/middleware.js";

const router = express.Router();

// Get pending hospitals
router.get(
  "/pending",
  requireAuth,
  requireRole("system_admin"),
  getPendingHospitals
);

// Approve hospital
router.put(
  "/:id/approve",
  requireAuth,
  requireRole("system_admin"),
  approveHospital
);

// Reject hospital
router.put(
  "/:id/reject",
  requireAuth,
  requireRole("system_admin"),
  rejectHospital
);

export default router;