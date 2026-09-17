import express from "express";
import{
    bookAppointment,
    getPatientAppointments,
    getDoctorAppointments,
    updateAppointmentStatus,
    getMyAppointments,
    getAppointmentById,
    startConsultation,
    joinConsultation,
    endConsultation,
}from "../controllers/AppointmentController.js";
import { requireAuth, requireApprovedDoctor } from "../config/middleware.js";

export const router = express.Router();
router.post("/book", requireAuth, bookAppointment);
router.get("/my", requireAuth, getMyAppointments);
router.get("/:id", requireAuth, getAppointmentById);
router.get("/patient/:patientId", getPatientAppointments);
router.get("/doctor/:doctorId", getDoctorAppointments);
router.patch("/:id/status", requireAuth, updateAppointmentStatus);
router.post("/:appointmentId/start", requireAuth, requireApprovedDoctor, startConsultation);
router.get("/:appointmentId/join", requireAuth, joinConsultation);
router.post("/:appointmentId/end", requireAuth, requireApprovedDoctor, endConsultation);

export default router;
