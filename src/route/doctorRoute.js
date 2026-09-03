import express from "express";
import {
  getAllDoctors,
  getDoctorById,
  getMyAvailability,
  createAvailability,
  deleteAvailability,
  getDoctorAppointments,
} from "../controllers/doctorController.js";
import { requireAuth, requireApprovedDoctor } from "../config/middleware.js";

const router = express.Router();

router.get("/", getAllDoctors);

router.get("/me/availability", requireAuth, requireApprovedDoctor, getMyAvailability);
router.post("/me/availability", requireAuth, requireApprovedDoctor, createAvailability);
router.delete("/me/availability/:id", requireAuth, requireApprovedDoctor, deleteAvailability);

router.get("/me/appointments", requireAuth, requireApprovedDoctor, getDoctorAppointments);

router.get("/:id", getDoctorById);

export default router;
