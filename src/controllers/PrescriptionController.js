import { sequelize } from "../config/db.js";
import Appointment from "../user/AppointmentModel.js";
import MedicalRecord from "../user/MedicalRecordModel.js";
import { resolveRecordAccess } from "../services/medicalRecordAccessService.js";
import Prescription from "../user/PrescriptionModel.js";
import PrescriptionItem from "../user/PrescriptionItemModel.js";
import User from "../user/user.model.js";
import Hospital from "../user/HospitalModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import { createPrescriptionPdf } from "../services/prescriptionPdfService.js";

const itemFields = [
  "medicationName",
  "dosage",
  "form",
  "route",
  "frequency",
  "duration",
  "quantity",
  "instructions",
];

const prescriptionInclude = [
  { model: User, as: "patient", attributes: ["id", "name", "email", "phone"] },
  { model: User, as: "doctor", attributes: ["id", "name", "specialty", "professionalRegistrationNumber"] },
  { model: Appointment, as: "appointment" },
  { model: PrescriptionItem, as: "items", order: [["id", "ASC"]] },
];

function normalizeItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: "Add at least one medication." };
  }

  const normalized = items.map((item) => {
    const result = {};
    itemFields.forEach((field) => {
      result[field] = typeof item?.[field] === "string" ? item[field].trim() : item?.[field] || null;
    });
    return result;
  });

  const invalid = normalized.some(
    (item) => !item.medicationName || !item.dosage || !item.frequency || !item.duration
  );
  return invalid
    ? { error: "Medication name, dosage, frequency and duration are required for every medication." }
    : { items: normalized };
}

async function findPrescription(id) {
  return Prescription.findByPk(id, { include: prescriptionInclude });
}

export const savePrescription = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const doctorId = req.user.id;
    const { appointmentId, medicalRecordId, items } = req.body;
    const normalized = normalizeItems(items);
    if (normalized.error) {
      await transaction.rollback();
      return res.status(400).json({ message: normalized.error });
    }

    const appointment = await Appointment.findByPk(appointmentId, { transaction });
    if (!appointment) {
      await transaction.rollback();
      return res.status(404).json({ message: "Appointment not found." });
    }
    if (appointment.doctorId !== doctorId) {
      await transaction.rollback();
      return res.status(403).json({ message: "You are not assigned to this appointment." });
    }
    if (appointment.status !== "IN_PROCESS") {
      await transaction.rollback();
      return res.status(400).json({ message: "Prescriptions can only be edited during an active consultation." });
    }

    // Prescribing during the consultation still requires the patient's active
    // authorization for this appointment, for online and on-site alike.
    const { authorized } = await resolveRecordAccess({
      doctorId,
      patientId: appointment.patientId,
      appointmentId: appointment.id,
    });
    if (!authorized) {
      await transaction.rollback();
      return res.status(403).json({ message: "Patient has not authorized you to access their medical records." });
    }

    if (medicalRecordId) {
      const record = await MedicalRecord.findOne({ where: { id: medicalRecordId, appointmentId, doctorId }, transaction });
      if (!record) {
        await transaction.rollback();
        return res.status(400).json({ message: "Medical record is not linked to this appointment." });
      }
    }

    let prescription = await Prescription.findOne({ where: { appointmentId }, transaction });
    if (prescription?.status === "HISTORICAL") {
      await transaction.rollback();
      return res.status(400).json({ message: "This prescription is historical and cannot be modified." });
    }

    if (!prescription) {
      prescription = await Prescription.create({
        patientId: appointment.patientId,
        doctorId,
        appointmentId,
        medicalRecordId: medicalRecordId || null,
        prescriptionDate: new Date(),
        status: "ACTIVE",
      }, { transaction });
    } else {
      prescription.medicalRecordId = medicalRecordId || prescription.medicalRecordId;
      await prescription.save({ transaction });
      await PrescriptionItem.destroy({ where: { prescriptionId: prescription.id }, transaction });
    }

    await PrescriptionItem.bulkCreate(
      normalized.items.map((item) => ({ ...item, prescriptionId: prescription.id })),
      { transaction }
    );
    await transaction.commit();

    return res.status(200).json({ message: "Prescription saved successfully.", prescription: await findPrescription(prescription.id) });
  } catch (error) {
    await transaction.rollback();
    console.error("Save prescription error:", error);
    return res.status(500).json({ message: "Unable to save the prescription." });
  }
};

export const getPrescriptionForAppointment = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const prescription = await Prescription.findOne({ where: { appointmentId }, include: prescriptionInclude });
    if (!prescription) return res.status(404).json({ message: "Prescription not found." });

    const userId = req.user.id;
    if (req.user.role === "PATIENT" && prescription.patientId !== userId) {
      return res.status(403).json({ message: "You do not have permission to view this prescription." });
    }
    if (req.user.role === "DOCTOR" && prescription.doctorId !== userId) {
      return res.status(403).json({ message: "You do not have permission to view this prescription." });
    }
    return res.status(200).json({ prescription });
  } catch (error) {
    console.error("Get appointment prescription error:", error);
    return res.status(500).json({ message: "Unable to load the prescription." });
  }
};

export const downloadPrescription = async (req, res) => {
  try {
    const prescription = await findPrescription(req.params.id);
    if (!prescription) return res.status(404).json({ message: "Prescription not found." });

    const userId = req.user.id;
    if (req.user.role === "PATIENT" && prescription.patientId !== userId) {
      return res.status(403).json({ message: "You do not have permission to download this prescription." });
    }
    if (req.user.role === "DOCTOR" && prescription.doctorId !== userId) {
      return res.status(403).json({ message: "You do not have permission to download this prescription." });
    }
    if (!["PATIENT", "DOCTOR"].includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission to download prescriptions." });
    }

    const hospital = await Hospital.findByPk(prescription.appointment?.hospitalId);
    if (!hospital) return res.status(404).json({ message: "Hospital not found for this prescription." });

    const { doc, reference } = createPrescriptionPdf(prescription, hospital);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="Medical_Prescription_${reference}.pdf"`);
    doc.pipe(res);
    doc.end();
  } catch (error) {
    console.error("Download prescription error:", error);
    if (!res.headersSent) return res.status(500).json({ message: "Unable to generate the prescription PDF." });
    return res.end();
  }
};

export const finalizePrescriptionsForAppointment = async (appointmentId, transaction) => {
  await Prescription.update(
    { status: "HISTORICAL" },
    { where: { appointmentId, status: "ACTIVE" }, transaction }
  );
};

export { prescriptionInclude };
