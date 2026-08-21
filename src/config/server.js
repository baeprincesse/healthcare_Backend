import "dotenv/config";
import express from "express";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";

import authRoutes from "../routes/auth.js";
import doctorRoutes from "../routes/doctors.js";
import appointmentRoutes from "../routes/appointments.js";
import adminRoutes from "../routes/admin.js";
import notificationRoutes from "../routes/notifications.js";
import { attachSocket } from "./socket.js";

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "*" }));
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ ok: true, service: "mediconnect-backend" }));

app.use("/api/auth", authRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);

app.use((req, res) => res.status(404).json({ error: "Not found." }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CLIENT_ORIGIN || "*" },
});
attachSocket(io);

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`MediConnect backend running on http://localhost:${PORT}`);
});
