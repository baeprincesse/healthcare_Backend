import Notification from "../user/NotificationModel.js";
import { sendConsultationStartedEmail } from "./emailService.js";
import { getIO } from "../config/io.js";

export async function notifyPatientConsultationStarted(appointment, doctor) {
  const patientId = appointment.patientId;
  const doctorName = doctor.name;
  const specialty = doctor.specialty || "";
  const isOnline = appointment.consultationType === "ONLINE";

  const title = "Consultation Started";
  const message = isOnline
    ? `Dr. ${doctorName} has started your video consultation.`
    : `Dr. ${doctorName} has started your consultation.`;

  await Notification.create({
    userId: patientId,
    type: "consultation_started",
    title,
    message,
    appointmentId: appointment.id,
    isRead: false,
  });

  const io = getIO();
  if (io) {
    io.to(`user_${patientId}`).emit("consultation:started", {
      appointmentId: appointment.id,
      doctorId: doctor.id,
      doctorName: doctorName,
      specialty: specialty,
      consultationType: appointment.consultationType,
      message: message,
    });
  }

  if (patientId !== doctor.id) {
    const { default: User } = await import("../user/user.model.js");
    const patient = await User.findByPk(patientId);
    if (patient) {
      await sendConsultationStartedEmail(patient, appointment, doctor);
    }
  }
}

export async function getNotificationsForUser(userId) {
  return await Notification.findAll({
    where: { userId },
    order: [["createdAt", "DESC"]],
  });
}

export async function markNotificationRead(notificationId, userId) {
  const notification = await Notification.findOne({
    where: { id: notificationId, userId },
  });
  if (!notification) return null;
  notification.isRead = true;
  await notification.save();
  return notification;
}

export async function markAllNotificationsRead(userId) {
  await Notification.update(
    { isRead: true },
    { where: { userId, isRead: false } }
  );
}
