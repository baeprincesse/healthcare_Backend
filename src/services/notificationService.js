import Notification from "../user/NotificationModel.js";
import { sendConsultationStartedEmail } from "./emailService.js";
import { getIO } from "../config/io.js";
import Appointment from "../user/AppointmentModel.js";
import User from "../user/user.model.js";
import Hospital from "../user/HospitalModel.js";
import { Op } from "sequelize";

function appointmentDateTime(appointment) {
  return new Date(`${appointment.appointmentDate}T${appointment.appointmentTime}`);
}

async function emitNotification(notification) {
  const io = getIO();
  if (io) {
    io.to(`user_${notification.userId}`).emit("notification:new", notification);
  }
}

export async function notifyDoctorAffiliationRequest(headAdminId, doctorInfo) {
  const exists = await Notification.findOne({
    where: { userId: headAdminId, type: "affiliation_request", appointmentId: null },
    message: { [Op.like]: `%${doctorInfo.doctorEmail}%` },
  });
  if (exists) return exists;

  const notification = await Notification.create({
    userId: headAdminId,
    type: "affiliation_request",
    title: "Doctor Affiliation Request",
    message: `Dr. ${doctorInfo.doctorName} (${doctorInfo.doctorEmail}) has requested affiliation with ${doctorInfo.hospitalName}. Specialty: ${doctorInfo.specialty}.`,
    isRead: false,
  });
  await emitNotification(notification);
  return notification;
}

export async function notifyAffiliationApproved(doctorId, hospitalName) {
  const notification = await Notification.create({
    userId: doctorId,
    type: "affiliation_request",
    title: "Affiliation Approved",
    message: `Your affiliation request with ${hospitalName} has been approved. You are now an affiliated doctor.`,
    isRead: false,
  });
  await emitNotification(notification);
  return notification;
}

export async function notifyAffiliationInvitation(doctorId, hospitalName) {
  const notification = await Notification.create({
    userId: doctorId,
    type: "affiliation_request",
    title: "Affiliation Invitation",
    message: `The Head Administrator of ${hospitalName} has invited you to join the hospital. Please accept or reject the invitation.`,
    isRead: false,
  });
  await emitNotification(notification);
  return notification;
}

export async function notifyAffiliationRejected(doctorId, hospitalName) {
  const notification = await Notification.create({
    userId: doctorId,
    type: "affiliation_request",
    title: "Affiliation Rejected",
    message: `Your affiliation request with ${hospitalName} has been rejected.`,
    isRead: false,
  });
  await emitNotification(notification);
  return notification;
}

export async function notifyAppointmentConfirmed(appointment, doctor) {
  const exists = await Notification.findOne({
    where: { userId: appointment.patientId, appointmentId: appointment.id, type: "appointment_confirmed" },
  });
  if (exists) return exists;

  const notification = await Notification.create({
    userId: appointment.patientId,
    type: "appointment_confirmed",
    title: "Appointment Confirmed",
    message: `Your appointment with Dr. ${doctor?.name || "your doctor"} is scheduled for ${appointment.appointmentDate} at ${appointment.appointmentTime}.`,
    appointmentId: appointment.id,
    isRead: false,
  });
  await emitNotification(notification);
  return notification;
}

export async function createUpcomingAppointmentReminders(userId) {
  const now = new Date();
  const limit = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const appointments = await Appointment.findAll({
    where: { patientId: userId, status: "PENDING" },
    include: [{ model: User, as: "doctor", attributes: ["id", "name"] }],
  });

  for (const appointment of appointments) {
    const startsAt = appointmentDateTime(appointment);
    if (startsAt < now || startsAt > limit) continue;

    const hours = Math.max(1, Math.round((startsAt.getTime() - now.getTime()) / 3600000));
    const exists = await Notification.findOne({
      where: { userId, appointmentId: appointment.id, type: "appointment_reminder" },
    });
    if (exists) continue;

    const notification = await Notification.create({
      userId,
      type: "appointment_reminder",
      title: "Upcoming Appointment",
      message: `Reminder: your appointment with Dr. ${appointment.doctor?.name || "your doctor"} is in about ${hours} hour${hours === 1 ? "" : "s"}, on ${appointment.appointmentDate} at ${appointment.appointmentTime}.`,
      appointmentId: appointment.id,
      isRead: false,
    });
    await emitNotification(notification);
  }
}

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
  await createUpcomingAppointmentReminders(userId);
  return await Notification.findAll({
    where: { userId },
    order: [["createdAt", "DESC"]],
  });
}

export async function notifyAppointmentDisapproved(appointment) {
  const notification = await Notification.create({
    userId: appointment.patientId,
    type: "appointment_confirmed",
    title: "Appointment Disapproved",
    message: `Your appointment on ${appointment.appointmentDate} at ${appointment.appointmentTime} has been disapproved.`,
    appointmentId: appointment.id,
    isRead: false,
  });
  await emitNotification(notification);
  return notification;
}

export async function notifyAppointmentRescheduled(appointment) {
  const notification = await Notification.create({
    userId: appointment.patientId,
    type: "appointment_confirmed",
    title: "Appointment Rescheduled",
    message: `Your appointment has been rescheduled to ${appointment.appointmentDate} at ${appointment.appointmentTime}.`,
    appointmentId: appointment.id,
    isRead: false,
  });
  await emitNotification(notification);
  return notification;
}

export async function notifyAppointmentReassigned(appointment) {
  const doctor = await User.findByPk(appointment.doctorId);
  const notification = await Notification.create({
    userId: appointment.patientId,
    type: "appointment_confirmed",
    title: "Appointment Reassigned",
    message: `Your appointment has been reassigned to Dr. ${doctor?.name || "a new doctor"}.`,
    appointmentId: appointment.id,
    isRead: false,
  });
  await emitNotification(notification);
  return notification;
}

export async function notifyAppointmentNoShow(appointment) {
  const notification = await Notification.create({
    userId: appointment.patientId,
    type: "appointment_confirmed",
    title: "Appointment Missed",
    message: `Your appointment on ${appointment.appointmentDate} at ${appointment.appointmentTime} has been marked as no-show.`,
    appointmentId: appointment.id,
    isRead: false,
  });
  await emitNotification(notification);
  return notification;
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
function formatAppointmentDate(dateValue) {
  if (!dateValue) return "the scheduled appointment";
  const parsed = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return String(dateValue);
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export async function notifyMedicalRecordAccessRequested({ patientId, doctor, appointment }) {
  const doctorName = doctor?.name || "Your doctor";
  const appointmentText = appointment
    ? ` for your appointment on ${formatAppointmentDate(appointment.appointmentDate)}`
    : "";

  const notification = await Notification.create({
    userId: patientId,
    type: "record",
    title: "Medical Record Access Request",
    message: `Dr. ${doctorName} has requested access to your medical records${appointmentText}.`,
    appointmentId: appointment?.id || null,
    isRead: false,
  });

  await emitNotification(notification);

  const io = getIO();
  if (io) {
    io.to(`user_${patientId}`).emit("medical_record_access:requested", {
      notificationId: notification.id,
      doctorId: doctor?.id || null,
      doctorName,
      appointmentId: appointment?.id || null,
      message: notification.message,
    });
  }

  return notification;
}

export async function notifyMedicalRecordAccessDecision({ doctorId, patient, decision, appointment }) {
  const accepted = decision === "ACCEPTED";
  const patientName = patient?.name || "The patient";
  const appointmentText = appointment
    ? ` for the appointment on ${formatAppointmentDate(appointment.appointmentDate)}`
    : "";

  const notification = await Notification.create({
    userId: doctorId,
    type: "record",
    title: accepted ? "Access Approved" : "Access Rejected",
    message: accepted
      ? `Your request to access the patient's medical records has been accepted${appointmentText}.`
      : `Your request to access the patient's medical records has been rejected${appointmentText}.`,
    appointmentId: appointment?.id || null,
    isRead: false,
  });

  await emitNotification(notification);

  const io = getIO();
  if (io) {
    io.to(`user_${doctorId}`).emit("medical_record_access:updated", {
      notificationId: notification.id,
      patientId: patient?.id || null,
      patientName,
      decision,
      appointmentId: appointment?.id || null,
      message: notification.message,
    });
  }

  return notification;
}
