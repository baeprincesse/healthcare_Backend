import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { createServer } from "http";
import { Server as SocketServer } from "socket.io";
import { connectDB } from "./src/config/db.js";
import { initAssociations } from "./src/config/associations.js";
import userRoutes from "./src/route/authRoute.js";
import AppointmentRoutes from "./src/route/AppointmentRoute.js";
import hospitalRoutes from "./src/route/HospitalRoute.js";
import invitationRoute from "./src/route/InvitationRoute.js";
import availabilityRoutes from "./src/route/AvailabilityRoute.js";
import adminHospitalRoute from "./src/route/adminHospitalRoute.js";
import doctorRoutes from "./src/route/doctorRoute.js";
import platformAdminRoute from "./src/route/platformAdminRoute.js";
import notificationRoutes from "./src/route/NotificationRoute.js";
import paymentRoutes from "./src/route/PaymentRoute.js";
import doctorApprovalRoute from "./src/route/DoctorApprovalRoute.js";
import medicalRecordAccessRoute from "./src/route/MedicalRecordAccessRoute.js";
import medicalRecordRoute from "./src/route/MedicalRecordRoute.js";
import prescriptionRoutes from "./src/route/PrescriptionRoute.js";
import aiRoute from "./src/route/aiRoute.js";
import patientProfileRoute from "./src/route/PatientProfileRoute.js";
import passwordResetRoute from "./src/route/passwordResetRoute.js";
import { initNotificationSocket } from "./src/socket/notificationSocket.js";
import { setIO } from "./src/config/io.js";
dotenv.config()
const app = express();
const httpServer = createServer(app);
const port = 3000;

const io = new SocketServer(httpServer, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

// Middleware
app.use(
  cors({
    origin: "http://localhost:5173",
  })
);
app.use(express.json());
app.use(express.json({ limit: "7mb" }));
app.use("/uploads", express.static("uploads"));

// Routes
app.use("/api/users", userRoutes);
app.use("/api/appointments", AppointmentRoutes);
app.use("/api/hospitals", hospitalRoutes);
app.use("/api/invitations", invitationRoute);
app.use("/api/availability", availabilityRoutes);
app.use("/api/admin/hospitals",adminHospitalRoute);
app.use("/api/doctors", doctorRoutes);
app.use( "/api/platform-admin",platformAdminRoute);
app.use("/api/notifications", notificationRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/doctor-approval", doctorApprovalRoute);
app.use("/api/medical-record-access", medicalRecordAccessRoute);
app.use("/api/medical-records", medicalRecordRoute);
app.use("/api/prescriptions", prescriptionRoutes);
app.use("/api/ai", aiRoute);
app.use("/api/patient-profile", patientProfileRoute);
app.use("/api/auth", passwordResetRoute);
app.use("/api/users", passwordResetRoute);

// Socket.IO
initNotificationSocket(io);
setIO(io);

export async function startServer() {
  await connectDB();
  initAssociations();

  return httpServer.listen(port, () => {
    console.log(`Server is running on port ${port}`);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  startServer();
}
export {app}