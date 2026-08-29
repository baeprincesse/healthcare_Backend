import express from "express";
import {
  getAllDoctors,
  getDoctorById,
  getMyAvailability,
  createAvailability,
  deleteAvailability,
  getDoctorAppointments,
} from "../controllers/doctorController.js";
import { requireAuth } from "../config/middleware.js";

const router = express.Router();

router.get("/", getAllDoctors);
router.get("/:id", getDoctorById);

router.get("/me/availability", requireAuth, getMyAvailability);
router.post("/me/availability", requireAuth, createAvailability);
router.delete("/me/availability/:id", requireAuth, deleteAvailability);

router.get("/me/appointments", requireAuth, getDoctorAppointments);

export default router;
