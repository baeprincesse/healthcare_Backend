import express from "express";
import { requireAuth, requireApprovedDoctor } from "../config/middleware.js";
import {
  createAvailability,
  getMyAvailability,
  getDoctorAvailableDates,
  getDoctorAvailableSlots,
  deleteAvailability,
} from "../controllers/AvailabilityController.js";

const router = express.Router();

// Doctor creates availability for a specific date
router.post("/create", requireAuth, requireApprovedDoctor, createAvailability);

// Doctor views own availability
router.get("/me", requireAuth, requireApprovedDoctor, getMyAvailability);

// Patient views available dates for a doctor
router.get("/doctor/:doctorId/dates", getDoctorAvailableDates);

// Patient views available slots for a doctor on a date
router.get("/doctor/:doctorId/slots", getDoctorAvailableSlots);

// Doctor deletes availability
router.delete("/:id", requireAuth, requireApprovedDoctor, deleteAvailability);

export default router;
