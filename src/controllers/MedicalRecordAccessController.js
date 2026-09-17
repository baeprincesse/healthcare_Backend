import { literal } from "sequelize";
import Appointment from "../user/AppointmentModel.js";
import MedicalRecordAccess, { ACCESS_STATUS } from "../user/MedicalRecordAccessModel.js";
import {
  AccessError,
  appointmentInclude,
  countPendingRequests,
  createAccessRequest,
  doctorProfileInclude,
  patientProfileInclude,
  respondToAccessRequest,
  revokeAccessForDoctor,
} from "../services/medicalRecordAccessService.js";

// Column must be table-qualified: joined tables (e.g. appointments) also have a `status` column.
const PENDING_FIRST = literal(
  "CASE WHEN `MedicalRecordAccess`.`status` = 'PENDING' THEN 0 ELSE 1 END"
);

function fail(res, error, fallbackMessage) {
  if (error instanceof AccessError) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  console.error(fallbackMessage, error);
  return res.status(500).json({ message: "Server error", error: error.message });
}

function pickRelevantAccess(accessList, appointmentId) {
  if (!accessList || accessList.length === 0) return null;
  return (
    accessList.find((access) => access.appointmentId === appointmentId) ||
    accessList[0]
  );
}

// ============================================================
// PATIENT SIDE
// ============================================================

export const getPatientAccessRequests = async (req, res) => {
  try {
    const patientId = req.user.id;

    const accesses = await MedicalRecordAccess.findAll({
      where: { patientId },
      include: [doctorProfileInclude, appointmentInclude],
      order: [PENDING_FIRST, ["createdAt", "DESC"]],
    });

    return res.status(200).json({
      message: "Medical record accesses retrieved successfully",
      accesses,
    });
  } catch (error) {
    return fail(res, error, "Get patient access requests error:");
  }
};

export const getPendingAccessRequestCount = async (req, res) => {
  try {
    const count = await countPendingRequests(req.user.id);
    return res.status(200).json({ count });
  } catch (error) {
    return fail(res, error, "Get pending access request count error:");
  }
};

export const acceptAccessRequest = async (req, res) => {
  try {
    const access = await respondToAccessRequest({
      requestId: req.params.id,
      patientId: req.user.id,
      decision: ACCESS_STATUS.ACCEPTED,
    });

    return res.status(200).json({
      message: "Access request accepted successfully",
      access,
    });
  } catch (error) {
    return fail(res, error, "Accept access request error:");
  }
};

export const rejectAccessRequest = async (req, res) => {
  try {
    const access = await respondToAccessRequest({
      requestId: req.params.id,
      patientId: req.user.id,
      decision: ACCESS_STATUS.REJECTED,
    });

    return res.status(200).json({
      message: "Access request rejected successfully",
      access,
    });
  } catch (error) {
    return fail(res, error, "Reject access request error:");
  }
};

export const checkAccess = async (req, res) => {
  try {
    const patientId = req.user.id;
    const { doctorId } = req.params;

    const access = await MedicalRecordAccess.findOne({
      where: { patientId, doctorId, status: ACCESS_STATUS.ACCEPTED },
      order: [["updatedAt", "DESC"]],
    });

    return res.status(200).json({
      hasAccess: Boolean(access),
      access,
    });
  } catch (error) {
    return fail(res, error, "Check access error:");
  }
};

export const getAuthorizedDoctors = async (req, res) => {
  try {
    const patientId = req.user.id;

    const accesses = await MedicalRecordAccess.findAll({
      where: { patientId, status: ACCESS_STATUS.ACCEPTED },
      include: [doctorProfileInclude],
      order: [["updatedAt", "DESC"]],
    });

    return res.status(200).json({
      message: "Authorized doctors retrieved successfully",
      doctors: accesses.map((access) => access.doctor),
    });
  } catch (error) {
    return fail(res, error, "Get authorized doctors error:");
  }
};

// Legacy companion routes kept for backwards compatibility. They now delegate
// to the same decision logic used by the accept/reject endpoints.
export const authorizeDoctor = async (req, res) => {
  try {
    const patientId = req.user.id;
    const { doctorId } = req.params;

    const pending = await MedicalRecordAccess.findOne({
      where: { patientId, doctorId, status: ACCESS_STATUS.PENDING },
      order: [["createdAt", "DESC"]],
    });

    if (pending) {
      const access = await respondToAccessRequest({
        requestId: pending.id,
        patientId,
        decision: ACCESS_STATUS.ACCEPTED,
      });
      return res.status(200).json({ message: "Doctor authorized successfully", access });
    }

    const accepted = await MedicalRecordAccess.findOne({
      where: { patientId, doctorId, status: ACCESS_STATUS.ACCEPTED },
    });

    if (accepted) {
      return res.status(200).json({ message: "Doctor is already authorized", access: accepted });
    }

    return res.status(404).json({ message: "No pending access request found for this doctor." });
  } catch (error) {
    return fail(res, error, "Authorize doctor error:");
  }
};

export const revokeDoctor = async (req, res) => {
  try {
    const access = await revokeAccessForDoctor({
      patientId: req.user.id,
      doctorId: req.params.doctorId,
    });

    return res.status(200).json({
      message: "Doctor access revoked successfully",
      access,
    });
  } catch (error) {
    return fail(res, error, "Revoke doctor error:");
  }
};

// ============================================================
// DOCTOR SIDE
// ============================================================

export const requestAccess = async (req, res) => {
  try {
    const { patientId, appointmentId } = req.body;

    // Every authorization is bound to one appointment of the care
    // relationship, so a grant can never cover the patient's whole record.
    const { access, created } = await createAccessRequest({
      doctorId: req.user.id,
      patientId: Number(patientId),
      appointmentId,
    });

    return res.status(created ? 201 : 200).json({
      message: created
        ? "Access request sent to the patient."
        : "An access request already exists for this appointment.",
      access,
    });
  } catch (error) {
    return fail(res, error, "Request access error:");
  }
};

export const getMyAccessRequests = async (req, res) => {
  try {
    const doctorId = req.user.id;

    const accesses = await MedicalRecordAccess.findAll({
      where: { doctorId },
      include: [patientProfileInclude, appointmentInclude],
      order: [PENDING_FIRST, ["createdAt", "DESC"]],
    });

    return res.status(200).json({
      message: "Access requests retrieved successfully",
      accesses,
    });
  } catch (error) {
    return fail(res, error, "Get my access requests error:");
  }
};

export const getDoctorPatients = async (req, res) => {
  try {
    const doctorId = req.user.id;

    const appointments = await Appointment.findAll({
      where: { doctorId },
      include: [patientProfileInclude],
      order: [["createdAt", "DESC"]],
    });

    const patientMap = new Map();
    for (const appointment of appointments) {
      if (!appointment.patient) continue;
      if (!patientMap.has(appointment.patient.id)) {
        patientMap.set(appointment.patient.id, {
          ...appointment.patient.toJSON(),
          lastAppointment: appointment.appointmentDate,
          appointmentId: appointment.id,
        });
      }
    }

    const patientIds = Array.from(patientMap.keys());

    const accesses = patientIds.length
      ? await MedicalRecordAccess.findAll({
          where: { doctorId, patientId: patientIds },
          order: [["updatedAt", "DESC"]],
        })
      : [];

    const accessesByPatient = new Map();
    for (const access of accesses) {
      const list = accessesByPatient.get(access.patientId) || [];
      list.push(access);
      accessesByPatient.set(access.patientId, list);
    }

    const patients = Array.from(patientMap.values()).map((patient) => {
      const access = pickRelevantAccess(
        accessesByPatient.get(patient.id),
        patient.appointmentId
      );

      return {
        ...patient,
        accessId: access ? access.id : null,
        accessStatus: access ? access.status : "NONE",
        authorized: access ? access.authorized : false,
        accessAppointmentId: access ? access.appointmentId : null,
      };
    });

    return res.status(200).json({
      message: "Patients retrieved successfully",
      patients,
    });
  } catch (error) {
    return fail(res, error, "Get doctor patients error:");
  }
};
