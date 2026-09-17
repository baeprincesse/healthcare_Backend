import fs from "fs";
import path from "path";
import { Op } from "sequelize";
import MedicalRecord from "../user/MedicalRecordModel.js";
import MedicalRecordAccess, { ACCESS_STATUS } from "../user/MedicalRecordAccessModel.js";
import Appointment from "../user/AppointmentModel.js";
import {
  findAuthorizedAccess,
  resolveRecordAccess,
  RECORD_ACCESS_CONSULTATION_STATUS,
} from "../services/medicalRecordAccessService.js";
import User from "../user/user.model.js";
import Hospital from "../user/HospitalModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import { getIO } from "../config/io.js";
import Notification from "../user/NotificationModel.js";
import { createMedicalRecordPdf } from "../services/medicalRecordPdfService.js";
import Prescription from "../user/PrescriptionModel.js";
import PrescriptionItem from "../user/PrescriptionItemModel.js";
import PatientProfile from "../user/PatientProfileModel.js";
import {
  decryptMedicalRecord,
  decryptMedicalRecords,
} from "../utils/encryption.js";
import { uploadBasePath } from "../config/upload.js";

export const uploadPatientMedicalDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No medical document was uploaded." });
    }

    const patientId = req.user.id;
    const { title, description } = req.body;
    const storedPath = path.join(uploadBasePath, req.file.filename).replace(/\\/g, "/");

    const record = await MedicalRecord.create({
      patientId,
      doctorId: patientId,
      appointmentId: null,
      diagnosis: title ? `Uploaded document: ${title}` : null,
      symptoms: description ? description : null,
      observations: storedPath,
      treatment: null,
      prescription: null,
      doctorNotes: null,
      recommendations: null,
    });

    return res.status(201).json({
      message: "Medical document uploaded successfully.",
      record: decryptMedicalRecord(record),
      file: {
        originalName: req.file.originalname,
        storedPath,
      },
    });
  } catch (error) {
    console.error("Upload patient document error:", error);
    return res.status(500).json({ message: "Server error while uploading the medical document." });
  }
};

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

    if (patientId && Number(patientId) !== appointment.patientId) {
      return res.status(403).json({
        message: "The patient supplied does not match this appointment",
      });
    }

    if (appointment.status !== RECORD_ACCESS_CONSULTATION_STATUS) {
      return res.status(400).json({
        message: "Consultation is not in progress",
      });
    }

    // Requires an active authorization for this exact doctor, patient and
    // appointment. Adding a record is never implied by the appointment alone.
    const { authorized } = await resolveRecordAccess({
      doctorId,
      patientId: appointment.patientId,
      appointmentId: appointment.id,
    });

    if (!authorized) {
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
        {
          model: Prescription,
          as: "structuredPrescription",
          include: [{ model: PrescriptionItem, as: "items" }],
        },
      ],
    });

    return res.status(201).json({
      message: "Medical record created successfully",
      record: decryptMedicalRecord(recordWithAssociations),
    });
  } catch (error) {
    console.error("Create medical record error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const updateMedicalRecord = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { id } = req.params;
    const {
      diagnosis,
      symptoms,
      observations,
      treatment,
      prescription,
      doctorNotes,
      recommendations,
    } = req.body;

    const record = await MedicalRecord.findByPk(id);
    if (!record) {
      return res.status(404).json({ message: "Medical record not found" });
    }

    // A doctor only ever edits a record they authored. Editing someone else's
    // entry would silently overwrite another clinician's note.
    if (record.doctorId !== doctorId) {
      return res.status(403).json({
        message: "You can only modify medical records you created",
      });
    }

    // Editing is a write to the record, so it carries the same requirements as
    // creating one: an appointment that is currently IN_PROCESS and an ACCEPTED
    // authorization bound to that same appointment.
    const { authorized, appointment, reason } = await resolveRecordAccess({
      doctorId,
      patientId: record.patientId,
      appointmentId: record.appointmentId,
    });

    if (!authorized) {
      const messages = {
        consultation_not_in_process:
          "Medical records can only be modified during an active consultation",
        no_authorization_for_appointment:
          "Patient has not authorized you to access their medical records",
      };
      return res.status(403).json({
        message:
          messages[reason] ||
          "You are not allowed to modify this medical record",
      });
    }

    const editableFields = [
      "diagnosis",
      "symptoms",
      "observations",
      "treatment",
      "prescription",
      "doctorNotes",
      "recommendations",
    ];

    // Only overwrite the fields the doctor actually sent, so a partial edit
    // cannot blank out the parts of the record they did not touch.
    editableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        record[field] = req.body[field] === "" ? null : req.body[field];
      }
    });

    await record.save();

    await Notification.create({
      userId: record.patientId,
      type: "other",
      title: "Medical Record Updated",
      message: "A medical record from your consultation has been updated.",
      appointmentId: record.appointmentId,
      isRead: false,
    });

    const io = getIO();
    if (io) {
      io.to(`user_${record.patientId}`).emit("medical_record:updated", {
        recordId: record.id,
        appointmentId: record.appointmentId,
        doctorId,
        message: "A medical record from your consultation has been updated.",
      });
    }

    const updatedRecord = await MedicalRecord.findByPk(record.id, {
      include: [
        { model: User, as: "patient", attributes: ["id", "name", "email", "phone"] },
        {
          model: User,
          as: "doctor",
          attributes: ["id", "name", "specialty", "professionalRegistrationNumber"],
        },
        { model: Appointment, as: "appointment" },
        {
          model: Prescription,
          as: "structuredPrescription",
          include: [{ model: PrescriptionItem, as: "items" }],
        },
      ],
    });

    return res.status(200).json({
      message: "Medical record updated successfully",
      record: decryptMedicalRecord(updatedRecord),
    });
  } catch (error) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Update medical record error:", error);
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
        {
          model: Prescription,
          as: "structuredPrescription",
          include: [{ model: PrescriptionItem, as: "items" }],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    const healthProfile = await PatientProfile.findOne({ where: { userId: patientId } });

    return res.status(200).json({
      message: "Medical records retrieved successfully",
      records: decryptMedicalRecords(records),
      healthProfile,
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

    // Only return records for patients who have authorized this doctor.
    // An ACCEPTED grant counts even if the legacy `authorized` flag drifted; a
    // rejected/withdrawn grant always hides the records again.
    const authorizedAccesses = await MedicalRecordAccess.findAll({
      where: { doctorId, status: ACCESS_STATUS.ACCEPTED },
      attributes: ["patientId"],
    });
    const authorizedPatientIds = authorizedAccesses.map((a) => a.patientId);

    const records = await MedicalRecord.findAll({
      where: {
        doctorId,
        patientId: { [Op.in]: authorizedPatientIds },
      },
      include: [
        { model: User, as: "patient", attributes: ["id", "name", "email", "phone"] },
        { model: Appointment, as: "appointment" },
        {
          model: Prescription,
          as: "structuredPrescription",
          include: [{ model: PrescriptionItem, as: "items" }],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      message: "Medical records retrieved successfully",
      records: decryptMedicalRecords(records),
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
        {
          model: Prescription,
          as: "structuredPrescription",
          include: [{ model: PrescriptionItem, as: "items" }],
        },
      ],
    });

    if (!record) {
      return res.status(404).json({
        message: "Medical record not found",
      });
    }

    if (userRole === "PATIENT" && record.patientId !== userId) {
      return res.status(403).json({
        message: "You do not have permission to view this record",
      });
    }

    if (userRole === "DOCTOR") {
      const access = await findAuthorizedAccess({
        doctorId: userId,
        patientId: record.patientId,
      });
      if (!access && record.doctorId !== userId) {
        return res.status(403).json({
          message: "You do not have permission to view this record",
        });
      }
    }

    return res.status(200).json({
      message: "Medical record retrieved successfully",
      record: decryptMedicalRecord(record),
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

    if (appointment.status !== RECORD_ACCESS_CONSULTATION_STATUS) {
      return res.status(400).json({
        message: "Consultation is not available for this appointment",
      });
    }

    const { authorized } = await resolveRecordAccess({
      doctorId,
      patientId: appointment.patientId,
      appointmentId: appointment.id,
    });

    if (!authorized) {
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

    const healthProfile = await PatientProfile.findOne({ where: { userId: appointment.patientId } });

    return res.status(200).json({
      message: "Medical records retrieved successfully",
      authorized: true,
      records: decryptMedicalRecords(records),
      healthProfile,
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
        {
          model: Prescription,
          as: "structuredPrescription",
          include: [{ model: PrescriptionItem, as: "items" }],
        },
      ],
    });

    if (!record) {
      return res.status(404).json({
        message: "Medical record not found",
      });
    }

    if (req.user.role !== "PATIENT") {
      return res.status(403).json({
        message: "Only patients can download medical records",
      });
    }

    if (record.patientId !== userId) {
      return res.status(403).json({
        message: "You do not have permission to download this record",
      });
    }

    if (!record.appointment) {
      return res.status(404).json({
        message: "Appointment not found for this medical record",
      });
    }

    const hospital = await Hospital.findByPk(record.appointment.hospitalId);
    if (!hospital) {
      return res.status(404).json({
        message: "Hospital not found for this medical record",
      });
    }

    const decryptedRecord = decryptMedicalRecord(record);
    const { doc, recordNumber } = createMedicalRecordPdf(decryptedRecord, hospital);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Medical_Record_${recordNumber}.pdf"`
    );
    doc.pipe(res);
    doc.end();
  } catch (error) {
    console.error("Download medical record error:", error);
    if (!res.headersSent) {
      return res.status(500).json({
        message: "Unable to generate the medical record PDF",
      });
    }
    return res.end();
  }
};
