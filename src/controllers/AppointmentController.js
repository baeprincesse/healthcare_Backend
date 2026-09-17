import { sequelize } from "../config/db.js";
import Appointment from "../user/AppointmentModel.js";
import MedicalRecordAccess, { ACCESS_STATUS } from "../user/MedicalRecordAccessModel.js";
import {
  applyAccessDecision,
  reconcileAccessOnConsultationStart,
} from "../services/medicalRecordAccessService.js";
import User from "../user/user.model.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import { Op } from "sequelize";
import { generateUniqueRoomName, buildJitsiMeetingUrl } from "../services/jitsiService.js";
import { notifyPatientConsultationStarted, notifyAppointmentConfirmed, notifyAppointmentDisapproved, notifyAppointmentRescheduled, notifyAppointmentReassigned, notifyAppointmentNoShow } from "../services/notificationService.js";
import { isSlotAvailable } from "../services/slotService.js";
import { finalizePrescriptionsForAppointment } from "./PrescriptionController.js";

const APPOINTMENT_DURATION_MINUTES = 30;

// ============================================================
// CENTRALIZED APPOINTMENT STATE MACHINE
// ============================================================

const APPOINTMENT_TRANSITIONS = {
  DRAFT: ["PENDING"],
  PENDING: ["CONFIRMED", "DISAPPROVED", "IN_PROCESS"],
  DISAPPROVED: [],
  CONFIRMED: ["RESCHEDULED", "REASSIGN", "NO_SHOW", "IN_PROCESS"],
  RESCHEDULED: ["CONFIRMED"],
  REASSIGN: ["CONFIRMED"],
  IN_PROCESS: ["TERMINATED"],
  TERMINATED: [],
  NO_SHOW: [],
};

const TERMINAL_STATES = ["DISAPPROVED", "TERMINATED", "NO_SHOW"];

function canTransition(currentStatus, newStatus) {
  return (APPOINTMENT_TRANSITIONS[currentStatus] || []).includes(newStatus);
}

function isTerminal(status) {
  return TERMINAL_STATES.includes(status);
}

function addMinutesToTime(timeStr, minutes) {
  const [h, m] = timeStr.split(":").map(Number);
  const totalMin = h * 60 + m + minutes;
  const newH = Math.floor(totalMin / 60);
  const newM = totalMin % 60;
  return `${String(newH).padStart(2, "0")}:${String(newM).padStart(2, "0")}`;
}

export const bookAppointment = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const patientId = req.user.id;
    const {
      doctorId,
      hospitalId,
      appointmentDate,
      appointmentTime,
      reason,
      consultationType,
      grantMedicalRecordAccess,
    } = req.body;

    if (!doctorId || !appointmentDate || !appointmentTime) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: "Doctor, appointment date and appointment time are required.",
      });
    }

    const normalizedType =
      consultationType === "ONLINE" ? "ONLINE" : "ON_SITE";

    const doctor = await User.findOne({
      where: { id: doctorId, role: "DOCTOR" },
      transaction,
    });

    if (!doctor) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: "Doctor not found.",
      });
    }

    let resolvedHospitalId = hospitalId;

    if (!resolvedHospitalId) {
      const membership = await HospitalMember.findOne({
        where: { userId: doctorId, role: "doctor" },
        transaction,
      });
      if (membership) {
        resolvedHospitalId = membership.hospitalId;
      }
    } else {
      const membership = await HospitalMember.findOne({
        where: { userId: doctorId, hospitalId: resolvedHospitalId, role: "doctor" },
        transaction,
      });
      if (!membership) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: "Doctor does not belong to the specified hospital.",
        });
      }
    }

    const endTime = addMinutesToTime(appointmentTime, APPOINTMENT_DURATION_MINUTES);

    const slotFree = await isSlotAvailable(
      doctorId,
      resolvedHospitalId,
      appointmentDate,
      appointmentTime,
      endTime
    );

    if (!slotFree) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        message: "This time slot is no longer available.",
      });
    }

    const existingAppointment = await Appointment.findOne({
      where: {
        doctorId,
        appointmentDate,
        appointmentTime,
        status: { [Op.in]: ["PENDING", "IN_PROCESS"] },
      },
      transaction,
    });

    if (existingAppointment) {
      await transaction.rollback();
      return res.status(409).json({
        success: false,
        message: "This time slot is already booked.",
      });
    }

    const appointment = await Appointment.create(
      {
        patientId,
        doctorId,
        hospitalId: resolvedHospitalId,
        consultationFee: doctor.consultationFee,
        appointmentDate,
        appointmentTime,
        endTime,
        reason: reason || null,
        consultationType: normalizedType,
        status: "DRAFT",
      },
      { transaction }
    );

    if (normalizedType === "ONLINE") {
      const roomName = generateUniqueRoomName(appointment.id);
      appointment.jitsiRoomName = roomName;
      appointment.jitsiMeetingUrl = buildJitsiMeetingUrl(roomName);
      await appointment.save({ transaction });
    }

    if (grantMedicalRecordAccess === true) {
      const [access] = await MedicalRecordAccess.findOrCreate({
        where: { patientId, doctorId, appointmentId: appointment.id },
        defaults: {
          patientId,
          doctorId,
          appointmentId: appointment.id,
          status: ACCESS_STATUS.PENDING,
          authorized: false,
        },
        transaction,
      });

      // The patient explicitly granted access while booking this appointment.
      applyAccessDecision(access, ACCESS_STATUS.ACCEPTED);
      await access.save({ transaction });
    }

    await transaction.commit();

    // DRAFT → PENDING transition
    appointment.status = "PENDING";
    await appointment.save();

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully.",
      data: appointment,
    });
  } catch (error) {
    await transaction.rollback();
    console.error("Book appointment error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while booking appointment.",
    });
  }
};

export const startConsultation = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const userId = req.user.id;
    const { appointmentId } = req.params;

    const user = await User.findByPk(userId, { transaction });
    if (!user || user.role !== "DOCTOR") {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message: "Only doctors can start a consultation.",
      });
    }

    const appointment = await Appointment.findByPk(appointmentId, {
      include: [
        {
          model: User,
          as: "patient",
          attributes: ["id", "name", "email"],
        },
      ],
      transaction,
    });

    if (!appointment) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (appointment.doctorId !== userId) {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message: "You are not authorized to start this consultation.",
      });
    }

    // CONFIRMED → IN_PROCESS
    if (!canTransition(appointment.status, "IN_PROCESS")) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot start consultation from state ${appointment.status}. Only CONFIRMED appointments can be started.`,
      });
    }

    appointment.status = "IN_PROCESS";
    appointment.startedAt = new Date();
    await appointment.save({ transaction });

    // Starting a consultation does not authorize anything by itself. It only
    // makes sure a patient-accepted request for this appointment is not still
    // marked PENDING; an unanswered request stays pending on purpose.
    await reconcileAccessOnConsultationStart({
      doctorId: appointment.doctorId,
      patientId: appointment.patientId,
      appointmentId: appointment.id,
    });

    await transaction.commit();

    await notifyPatientConsultationStarted(appointment, user);

    return res.status(200).json({
      success: true,
      message: "Consultation started successfully.",
      data: {
        appointmentId: appointment.id,
        jitsiRoomName: appointment.jitsiRoomName,
        jitsiMeetingUrl: appointment.jitsiMeetingUrl,
        status: appointment.status,
        startedAt: appointment.startedAt,
      },
    });
  } catch (error) {
    await transaction.rollback();
    console.error("Start consultation error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while starting consultation.",
    });
  }
};

export const joinConsultation = async (req, res) => {
  try {
    const userId = req.user.id;
    const { appointmentId } = req.params;

    const appointment = await Appointment.findByPk(appointmentId);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    const isPatient = appointment.patientId === userId;
    const isDoctor = appointment.doctorId === userId;

    if (!isPatient && !isDoctor) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to join this consultation.",
      });
    }

    if (appointment.consultationType !== "ONLINE") {
      return res.status(400).json({
        success: false,
        message: "This appointment is not an online consultation.",
      });
    }

    if (appointment.status === "PENDING" || appointment.status === "CONFIRMED") {
      return res.status(403).json({
        success: false,
        message: "The doctor has not started the consultation yet.",
      });
    }

    if (appointment.status === "TERMINATED") {
      return res.status(400).json({
        success: false,
        message: "This consultation has already been terminated.",
      });
    }

    if (isTerminal(appointment.status)) {
      return res.status(400).json({
        success: false,
        message: `This appointment is in a terminal state: ${appointment.status}.`,
      });
    }

    return res.status(200).json({
      success: true,
      message: "You can join the consultation.",
      data: {
        appointmentId: appointment.id,
        jitsiRoomName: appointment.jitsiRoomName,
        jitsiMeetingUrl: appointment.jitsiMeetingUrl,
        status: appointment.status,
      },
    });
  } catch (error) {
    console.error("Join consultation error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
    });
  }
};

export const endConsultation = async (req, res) => {
  const transaction = await sequelize.transaction();

  try {
    const userId = req.user.id;
    const { appointmentId } = req.params;

    const user = await User.findByPk(userId, { transaction });
    if (!user || user.role !== "DOCTOR") {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message: "Only doctors can end a consultation.",
      });
    }

    const appointment = await Appointment.findByPk(appointmentId, { transaction });

    if (!appointment) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (appointment.doctorId !== userId) {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message: "You are not authorized to end this consultation.",
      });
    }

    // IN_PROCESS → TERMINATED
    if (!canTransition(appointment.status, "TERMINATED")) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Cannot end consultation from state ${appointment.status}. Only IN_PROCESS consultations can be terminated.`,
      });
    }

    appointment.status = "TERMINATED";
    appointment.terminatedAt = new Date();
    await appointment.save({ transaction });
    await finalizePrescriptionsForAppointment(appointment.id, transaction);

    await transaction.commit();

    return res.status(200).json({
      success: true,
      message: "Consultation ended successfully.",
      data: {
        appointmentId: appointment.id,
        status: appointment.status,
        terminatedAt: appointment.terminatedAt,
      },
    });
  } catch (error) {
    await transaction.rollback();
    console.error("End consultation error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while ending consultation.",
    });
  }
};

export const getAppointmentById = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const appointment = await Appointment.findByPk(id, {
      include: [
        {
          model: User,
          as: "patient",
          attributes: ["id", "name", "email", "phone"],
        },
        {
          model: User,
          as: "doctor",
          attributes: ["id", "name", "email", "specialty"],
        },
      ],
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    const isPatient = appointment.patientId === userId;
    const isDoctor = appointment.doctorId === userId;

    if (!isPatient && !isDoctor) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this appointment.",
      });
    }

    return res.status(200).json({
      success: true,
      data: appointment,
    });
  } catch (error) {
    console.error("Get appointment by id error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
    });
  }
};

export const getMyAppointments = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    let where = {};
    const patientMode = req.headers["x-active-mode"] === "patient";
    if (user.role === "DOCTOR" && !patientMode) {
      where.doctorId = userId;
    } else {
      where.patientId = userId;
    }

    const appointments = await Appointment.findAll({
      where,
      include: [
        {
          model: User,
          as: user.role === "DOCTOR" ? "patient" : "doctor",
          attributes: ["id", "name", "email", "phone", "specialty"],
        },
      ],
      order: [
        ["appointmentDate", "ASC"],
        ["appointmentTime", "ASC"],
      ],
    });

    return res.status(200).json({
      success: true,
      data: appointments,
    });
  } catch (error) {
    console.error("Get my appointments error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
    });
  }
};

export const getPatientAppointments = async (req, res) => {
  try {
    const { patientId } = req.params;

    const appointments = await Appointment.findAll({
      where: { patientId },
      order: [
        ["appointmentDate", "ASC"],
        ["appointmentTime", "ASC"],
      ],
    });

    return res.status(200).json({
      message: "Patient appointments retrieved successfully.",
      appointments,
    });
  } catch (error) {
    console.error("Get patient appointments error:", error);
    return res.status(500).json({
      message: "Server error while retrieving appointments",
    });
  }
};

export const getDoctorAppointments = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const appointments = await Appointment.findAll({
      where: { doctorId },
      order: [
        ["appointmentDate", "ASC"],
        ["appointmentTime", "ASC"],
      ],
    });

    return res.status(200).json({
      message: "Doctor appointments retrieved successfully.",
      appointments,
    });
  } catch (error) {
    console.error("Get doctor appointments error:", error);
    return res.status(500).json({
      message: "Server error while retrieving appointments",
    });
  }
};

export const updateAppointmentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, newDate, newTime, newDoctorId } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    const appointment = await Appointment.findByPk(id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (isTerminal(appointment.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot modify an appointment in terminal state: ${appointment.status}.`,
      });
    }

    // Determine the target state based on the action
    let targetStatus = null;

    if (status) {
      // Direct status update via the generic endpoint
      if (!canTransition(appointment.status, status)) {
        return res.status(400).json({
          success: false,
          message: `Cannot transition from ${appointment.status} to ${status}.`,
        });
      }
      targetStatus = status;
    }

    if (!targetStatus) {
      return res.status(400).json({
        success: false,
        message: "No valid status transition requested.",
      });
    }

    // Role-based permission checks
    const isPatient = appointment.patientId === userId;
    const isDoctor = appointment.doctorId === userId;

    if (userRole === "PATIENT" && !isPatient) {
      return res.status(403).json({
        success: false,
        message: "You can only manage your own appointments.",
      });
    }
    if (userRole === "DOCTOR" && !isDoctor) {
      return res.status(403).json({
        success: false,
        message: "You can only manage your own appointments.",
      });
    }

    // Apply state-specific side effects
    if (targetStatus === "IN_PROCESS") {
      if (userRole !== "DOCTOR" || !isDoctor) {
        return res.status(403).json({
          success: false,
          message: "Only the assigned doctor can start a consultation.",
        });
      }
      appointment.startedAt = new Date();
    }

    if (targetStatus === "TERMINATED") {
      if (userRole !== "DOCTOR" || !isDoctor) {
        return res.status(403).json({
          success: false,
          message: "Only the assigned doctor can end a consultation.",
        });
      }
      appointment.terminatedAt = new Date();
    }

    if (targetStatus === "RESCHEDULED") {
      if (userRole !== "DOCTOR" || !isDoctor) {
        return res.status(403).json({
          success: false,
          message: "Only the assigned doctor can reschedule an appointment.",
        });
      }
      if (newDate) appointment.appointmentDate = newDate;
      if (newTime) appointment.appointmentTime = newTime;
    }

    if (targetStatus === "REASSIGN") {
      if (userRole !== "DOCTOR" || !isDoctor) {
        return res.status(403).json({
          success: false,
          message: "Only the assigned doctor can reassign an appointment.",
        });
      }
      if (newDoctorId) appointment.doctorId = newDoctorId;
    }

    if (targetStatus === "NO_SHOW") {
      if (userRole !== "DOCTOR" || !isDoctor) {
        return res.status(403).json({
          success: false,
          message: "Only the assigned doctor can mark an appointment as no-show.",
        });
      }
    }

    appointment.status = targetStatus;
    await appointment.save();

    // Trigger notifications for state changes
    if (targetStatus === "CONFIRMED") {
      const doctor = await User.findByPk(appointment.doctorId);
      await notifyAppointmentConfirmed(appointment, doctor);
    } else if (targetStatus === "DISAPPROVED") {
      await notifyAppointmentDisapproved(appointment);
    } else if (targetStatus === "RESCHEDULED") {
      await notifyAppointmentRescheduled(appointment);
    } else if (targetStatus === "REASSIGN") {
      await notifyAppointmentReassigned(appointment);
    } else if (targetStatus === "NO_SHOW") {
      await notifyAppointmentNoShow(appointment);
    }

    return res.status(200).json({
      success: true,
      message: `Appointment transitioned to ${targetStatus}.`,
      data: appointment,
    });
  } catch (error) {
    console.error("Update appointment status error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while updating appointment.",
    });
  }
};
