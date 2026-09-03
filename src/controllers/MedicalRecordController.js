import MedicalRecord from "../user/MedicalRecordModel.js";
import MedicalRecordAccess from "../user/MedicalRecordAccessModel.js";
import Appointment from "../user/AppointmentModel.js";
import User from "../user/user.model.js";
import Hospital from "../user/HospitalModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import { getIO } from "../config/io.js";
import Notification from "../user/NotificationModel.js";

export const createMedicalRecord = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const {
      patientId,
      appointmentId,
      diagnosis,
      symptoms,
      observations,
      treatment,
      prescription,
      doctorNotes,
      recommendations,
    } = req.body;

    const appointment = await Appointment.findByPk(appointmentId);
    if (!appointment) {
      return res.status(404).json({
        message: "Appointment not found",
      });
    }

    if (appointment.doctorId !== doctorId) {
      return res.status(403).json({
        message: "You are not assigned to this appointment",
      });
    }

    if (appointment.status !== "IN_PROCESS") {
      return res.status(400).json({
        message: "Consultation is not in progress",
      });
    }

    const access = await MedicalRecordAccess.findOne({
      where: { patientId: appointment.patientId, doctorId, authorized: true },
    });

    if (!access) {
      return res.status(403).json({
        message: "Patient has not authorized you to access their medical records",
      });
    }

    const record = await MedicalRecord.create({
      patientId: appointment.patientId,
      doctorId,
      appointmentId,
      diagnosis: diagnosis || null,
      symptoms: symptoms || null,
      observations: observations || null,
      treatment: treatment || null,
      prescription: prescription || null,
      doctorNotes: doctorNotes || null,
      recommendations: recommendations || null,
    });

    await Notification.create({
      userId: appointment.patientId,
      type: "other",
      title: "New Medical Record",
      message: `A new medical record has been added following your consultation.`,
      appointmentId,
      isRead: false,
    });

    const io = getIO();
    if (io) {
      io.to(`user_${appointment.patientId}`).emit("medical_record:created", {
        recordId: record.id,
        appointmentId,
        doctorId,
        message: "A new medical record has been added following your consultation.",
      });
    }

    const recordWithAssociations = await MedicalRecord.findByPk(record.id, {
      include: [
        { model: User, as: "patient", attributes: ["id", "name", "email", "phone"] },
        {
          model: User,
          as: "doctor",
          attributes: ["id", "name", "specialty", "professionalRegistrationNumber"],
        },
        { model: Appointment, as: "appointment" },
      ],
    });

    return res.status(201).json({
      message: "Medical record created successfully",
      record: recordWithAssociations,
    });
  } catch (error) {
    console.error("Create medical record error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const getPatientMedicalRecords = async (req, res) => {
  try {
    const patientId = req.user.id;

    const records = await MedicalRecord.findAll({
      where: { patientId },
      include: [
        {
          model: User,
          as: "doctor",
          attributes: ["id", "name", "specialty", "professionalRegistrationNumber"],
          include: [
            {
              model: HospitalMember,
              as: "memberships",
              include: [
                {
                  model: Hospital,
                  as: "hospital",
                  attributes: ["id", "name"],
                },
              ],
            },
          ],
        },
        { model: Appointment, as: "appointment" },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      message: "Medical records retrieved successfully",
      records,
    });
  } catch (error) {
    console.error("Get patient medical records error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const getDoctorMedicalRecords = async (req, res) => {
  try {
    const doctorId = req.user.id;

    const records = await MedicalRecord.findAll({
      where: { doctorId },
      include: [
        { model: User, as: "patient", attributes: ["id", "name", "email", "phone"] },
        { model: Appointment, as: "appointment" },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      message: "Medical records retrieved successfully",
      records,
    });
  } catch (error) {
    console.error("Get doctor medical records error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const getMedicalRecordById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    const record = await MedicalRecord.findByPk(id, {
      include: [
        {
          model: User,
          as: "patient",
          attributes: ["id", "name", "email", "phone"],
        },
        {
          model: User,
          as: "doctor",
          attributes: ["id", "name", "specialty", "professionalRegistrationNumber"],
          include: [
            {
              model: HospitalMember,
              as: "memberships",
              include: [
                {
                  model: Hospital,
                  as: "hospital",
                  attributes: ["id", "name"],
                },
              ],
            },
          ],
        },
        { model: Appointment, as: "appointment" },
      ],
    });

    if (!record) {
      return res.status(404).json({
        message: "Medical record not found",
      });
    }

    if (userRole === "patient" && record.patientId !== userId) {
      return res.status(403).json({
        message: "You do not have permission to view this record",
      });
    }

    if (userRole === "doctor") {
      const access = await MedicalRecordAccess.findOne({
        where: { patientId: record.patientId, doctorId: userId, authorized: true },
      });
      if (!access && record.doctorId !== userId) {
        return res.status(403).json({
          message: "You do not have permission to view this record",
        });
      }
    }

    return res.status(200).json({
      message: "Medical record retrieved successfully",
      record,
    });
  } catch (error) {
    console.error("Get medical record error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const getMedicalRecordForConsultation = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { appointmentId } = req.params;

    const appointment = await Appointment.findByPk(appointmentId);
    if (!appointment) {
      return res.status(404).json({
        message: "Appointment not found",
      });
    }

    if (appointment.doctorId !== doctorId) {
      return res.status(403).json({
        message: "You are not assigned to this appointment",
      });
    }

    if (appointment.status !== "IN_PROCESS") {
      return res.status(400).json({
        message: "Consultation is not in progress",
      });
    }

    const access = await MedicalRecordAccess.findOne({
      where: { patientId: appointment.patientId, doctorId, authorized: true },
    });

    if (!access) {
      return res.status(403).json({
        message: "Patient has not authorized you to access their medical records",
        authorized: false,
      });
    }

    const records = await MedicalRecord.findAll({
      where: { patientId: appointment.patientId },
      include: [
        {
          model: User,
          as: "doctor",
          attributes: ["id", "name", "specialty"],
        },
        { model: Appointment, as: "appointment" },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      message: "Medical records retrieved successfully",
      records,
      authorized: true,
    });
  } catch (error) {
    console.error("Get medical record for consultation error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const downloadMedicalRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    const record = await MedicalRecord.findByPk(id, {
      include: [
        {
          model: User,
          as: "patient",
          attributes: ["id", "name", "email", "phone"],
        },
        {
          model: User,
          as: "doctor",
          attributes: ["id", "name", "specialty", "professionalRegistrationNumber"],
          include: [
            {
              model: HospitalMember,
              as: "memberships",
              include: [
                {
                  model: Hospital,
                  as: "hospital",
                  attributes: ["id", "name"],
                },
              ],
            },
          ],
        },
        { model: Appointment, as: "appointment" },
      ],
    });

    if (!record) {
      return res.status(404).json({
        message: "Medical record not found",
      });
    }

    if (userRole === "patient" && record.patientId !== userId) {
      return res.status(403).json({
        message: "You do not have permission to download this record",
      });
    }

    if (userRole === "doctor") {
      const access = await MedicalRecordAccess.findOne({
        where: { patientId: record.patientId, doctorId: userId, authorized: true },
      });
      if (!access && record.doctorId !== userId) {
        return res.status(403).json({
          message: "You do not have permission to download this record",
        });
      }
    }

    const patientName = record.patient?.name || "Unknown";
    const doctorName = record.doctor?.name || "Unknown";
    const hospitalName = record.doctor?.memberships?.[0]?.hospital?.name || "N/A";
    const appointmentDate = record.appointment?.appointmentDate || "N/A";

    const content = `
MEDICAL RECORD
==============

Patient: ${patientName}
Doctor: Dr. ${doctorName}
Specialty: ${record.doctor?.specialty || "N/A"}
Hospital: ${hospitalName}
Date: ${appointmentDate}

DIAGNOSIS
---------
${record.diagnosis || "N/A"}

SYMPTOMS
--------
${record.symptoms || "N/A"}

OBSERVATIONS
------------
${record.observations || "N/A"}

TREATMENT
---------
${record.treatment || "N/A"}

PRESCRIPTION
------------
${record.prescription || "N/A"}

DOCTOR'S NOTES
--------------
${record.doctorNotes || "N/A"}

RECOMMENDATIONS
---------------
${record.recommendations || "N/A"}

Created: ${record.createdAt}
    `.trim();

    res.setHeader("Content-Type", "text/plain");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="medical-record-${id}.txt"`
    );
    return res.send(content);
  } catch (error) {
    console.error("Download medical record error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};
