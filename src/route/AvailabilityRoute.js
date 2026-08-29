import express from "express";

import {
  createAvailability,
  getDoctorAvailability,
  deleteAvailability,
} from "../controllers/AvailabilityController.js";

const router = express.Router();

// Doctor creates availability
router.post("/create", createAvailability);

// Patient/doctor views availability
router.get("/doctor/:doctorId", getDoctorAvailability);

// Delete availability
router.delete("/:id", deleteAvailability);

export default router;