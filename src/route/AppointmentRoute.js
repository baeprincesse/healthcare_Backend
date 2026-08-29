import express from "express";
import{
    bookAppointment,
    getPatientAppointments,
   getDoctorAppointments,
    updateAppointmentStatus,
    getMyAppointments,
    getAppointmentById,
    // deleteAppointment,
}from "../controllers/AppointmentController.js";
import { requireAuth } from "../config/middleware.js";

export const router = express.Router();
router.post("/book", requireAuth, bookAppointment);
router.get("/my", requireAuth, getMyAppointments);
router.get("/:id", requireAuth, getAppointmentById);
router.get("/patient/:patientId", getPatientAppointments);
router.get("/doctor/:doctorId", getDoctorAppointments);
router.patch("/:id/status", updateAppointmentStatus);
// router.delete("/:id", deleteAppointment);

export default router;