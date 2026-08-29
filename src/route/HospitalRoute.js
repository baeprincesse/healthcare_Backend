import express from "express";

import {
  createHospital,
  getMyHospital,
  searchHospitals,
  updateMyHospital,
  getMyHospitalStaff,
  getMyHospitalAppointments,
  getMyHospitalStats,
} from "../controllers/HospitalController.js";

import {
  requireAuth,
} from "../config/middleware.js";

const router = express.Router();

// Public hospital search (used during doctor registration)
router.get("/search", searchHospitals);

// Create hospital
router.post(
  "/create",
  requireAuth,
  createHospital
);


// Get logged-in admin's hospital
router.get(
  "/my-hospital",
  requireAuth,
  getMyHospital
);

// Update logged-in admin's hospital information
router.put(
  "/my-hospital",
  requireAuth,
  updateMyHospital
);

// Get logged-in admin's hospital staff
router.get(
  "/my-hospital/staff",
  requireAuth,
  getMyHospitalStaff
);

// Get logged-in admin's hospital appointments
router.get(
  "/my-hospital/appointments",
  requireAuth,
  getMyHospitalAppointments
);

// Get logged-in admin's hospital stats
router.get(
  "/my-hospital/stats",
  requireAuth,
  getMyHospitalStats
);

export default router;