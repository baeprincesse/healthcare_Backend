import { Op } from "sequelize";
import Appointment from "../user/AppointmentModel.js";
import MedicalRecordAccess, { ACCESS_STATUS } from "../user/MedicalRecordAccessModel.js";
import User from "../user/user.model.js";
import Hospital from "../user/HospitalModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import {
  notifyMedicalRecordAccessRequested,
  notifyMedicalRecordAccessDecision,
} from "./notificationService.js";

const ACTIVE_APPOINTMENT_STATUSES = ["CONFIRMED", "IN_PROCESS"];

/**
 * An appointment in one of these states is a care relationship the patient has
 * already agreed to by booking it, so the assigned doctor is allowed to work on
 * that patient's medical record (add records / prescribe) for its duration.
 */
/**
 * The only consultation state in which a doctor may touch a patient's record.
 */
export const RECORD_ACCESS_CONSULTATION_STATUS = "IN_PROCESS";

const DOCTOR_ATTRIBUTES = [
  "id",
  "name",
  "email",
  "specialty",
  "professionalRegistrationNumber",
];

export const doctorProfileInclude = {
  model: User,
  as: "doctor",
  attributes: DOCTOR_ATTRIBUTES,
  include: [
    {
      model: HospitalMember,
      as: "memberships",
      include: [{ model: Hospital, as: "hospital", attributes: ["id", "name"] }],
    },
  ],
};

export const patientProfileInclude = {
  model: User,
  as: "patient",
  attributes: ["id", "name", "email", "phone"],
};

export const appointmentInclude = {
  model: Appointment,
  as: "appointment",
  attributes: [
    "id",
    "appointmentDate",
    "appointmentTime",
    "consultationType",
    "status",
    "hospitalId",
  ],
};

export const accessRequestInclude = [
  doctorProfileInclude,
  patientProfileInclude,
  appointmentInclude,
];

export class AccessError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "AccessError";
    this.statusCode = statusCode;
  }
}

/**
 * Single source of truth for a decision on an access request. The boolean
 * `authorized` column is kept in lockstep with `status` so every existing
 * read path that filters on `authorized: true` stays correct.
 */
export function applyAccessDecision(access, decision) {
  const accepted = decision === ACCESS_STATUS.ACCEPTED;
  const now = new Date();

  access.status = decision;
  access.authorized = accepted;
  access.respondedAt = now;
  access.authorizedAt = accepted ? now : null;
  access.revokedAt = accepted ? null : now;

  return access;
}

/**
 * The consultation gates require an authorization bound to the exact
 * appointment. A grant that is patient-wide (`appointmentId: null`) is split:
 * the original row becomes the grant for this appointment and a copy keeps the
 * patient-wide scope, so narrower grants never widen access.
 */
async function bindAccessToAppointment(access, appointmentId) {
  if (!access || access.appointmentId || !appointmentId) return access;

  await MedicalRecordAccess.create({
    doctorId: access.doctorId,
    patientId: access.patientId,
    appointmentId: null,
    status: access.status,
    authorized: access.authorized,
    authorizedAt: access.authorizedAt,
    respondedAt: access.respondedAt,
    revokedAt: access.revokedAt,
  });

  access.appointmentId = Number(appointmentId);
  await access.save();

  return access;
}

async function resolveAppointment(doctorId, patientId, appointmentId) {
  if (appointmentId) {
    const appointment = await Appointment.findOne({
      where: { id: appointmentId, doctorId, patientId },
    });
    if (!appointment) {
      throw new AccessError(404, "This appointment does not belong to you and this patient.");
    }
    return appointment;
  }

  const activeAppointment = await Appointment.findOne({
    where: { doctorId, patientId, status: { [Op.in]: ACTIVE_APPOINTMENT_STATUSES } },
    order: [
      ["appointmentDate", "DESC"],
      ["appointmentTime", "DESC"],
    ],
  });
  if (activeAppointment) return activeAppointment;

  const latestAppointment = await Appointment.findOne({
    where: { doctorId, patientId },
    order: [
      ["appointmentDate", "DESC"],
      ["appointmentTime", "DESC"],
    ],
  });
  if (!latestAppointment) {
    throw new AccessError(404, "No appointment found between you and this patient.");
  }
  return latestAppointment;
}

/**
 * Normalizes an ACCEPTED grant whose boolean `authorized` flag drifted out of
 * sync (older rows, patient-driven `accept` where the boolean was never set).
 * Without this, such a row passes `status: ACCEPTED` checks but is invisible to
 * every read path that still filters on `authorized: true`.
 */
async function ensureAuthorizedFlag(access) {
  if (!access || access.status !== ACCESS_STATUS.ACCEPTED || access.authorized) {
    return access;
  }

  access.authorized = true;
  access.authorizedAt = access.authorizedAt || new Date();
  access.revokedAt = null;
  await access.save();
  return access;
}

/**
 * Doctor side. Creates (or refreshes) a PENDING request for one care
 * relationship. Never authorizes the doctor.
 */
export async function createAccessRequest({ doctorId, patientId, appointmentId }) {
  if (!patientId) {
    throw new AccessError(400, "A patient is required to request medical record access.");
  }

  const patient = await User.findByPk(patientId);
  if (!patient || patient.role !== "PATIENT") {
    throw new AccessError(404, "Patient not found.");
  }

  const appointment = await resolveAppointment(doctorId, patientId, appointmentId);

  let access = await MedicalRecordAccess.findOne({
    where: { doctorId, patientId, appointmentId: appointment.id },
  });

  // Any authorization must be scoped to one appointment. A legacy
  // relationship-wide row (`appointmentId: null`) is re-scoped here so the
  // consultation gates, which demand an appointment-bound grant, accept it.
  if (access && access.appointmentId === null) {
    access.appointmentId = appointment.id;
    await access.save();
  }

  let created = false;

  if (!access) {
    access = await MedicalRecordAccess.create({
      doctorId,
      patientId,
      appointmentId: appointment.id,
      status: ACCESS_STATUS.PENDING,
      authorized: false,
    });
    created = true;
  } else if (access.status !== ACCESS_STATUS.ACCEPTED) {
    access.status = ACCESS_STATUS.PENDING;
    access.authorized = false;
    access.authorizedAt = null;
    access.revokedAt = null;
    access.respondedAt = null;
    await access.save();
    created = true;
  }

  if (created) {
    const doctor = await User.findByPk(doctorId);
    await notifyMedicalRecordAccessRequested({ patientId, doctor, appointment });
  }

  return { access, created, appointment };
}

/**
 * Patient side. Only the patient that owns the request can answer it, and only
 * while the request is still PENDING.
 */
export async function respondToAccessRequest({ requestId, patientId, decision }) {
  if (![ACCESS_STATUS.ACCEPTED, ACCESS_STATUS.REJECTED].includes(decision)) {
    throw new AccessError(400, "Invalid access decision.");
  }

  const access = await MedicalRecordAccess.findByPk(requestId, {
    include: accessRequestInclude,
  });

  if (!access) {
    throw new AccessError(404, "Access request not found.");
  }

  if (access.patientId !== patientId) {
    throw new AccessError(403, "You can only respond to your own medical record access requests.");
  }

  if (access.status !== ACCESS_STATUS.PENDING) {
    const pastTense = access.status === ACCESS_STATUS.ACCEPTED ? "accepted" : "rejected";
    throw new AccessError(400, `This access request has already been ${pastTense}.`);
  }

  // Accepting a request authorizes exactly the care relationship that was
  // asked about - never a general key to the patient's whole record.
  if (decision === ACCESS_STATUS.ACCEPTED) {
    const appointmentId = access.appointmentId || access.appointment?.id;
    await bindAccessToAppointment(access, appointmentId);
  }

  applyAccessDecision(access, decision);
  await access.save();

  await notifyMedicalRecordAccessDecision({
    doctorId: access.doctorId,
    patient: access.patient,
    decision,
    appointment: access.appointment,
  });

  return access;
}

/**
 * Consultation side. Starting a consultation does NOT create an authorization -
 * the patient still has to accept the request. This only refreshes an already
 * accepted request when it has fallen back to PENDING, as long as the patient
 * never explicitly refused.
 *
 * Existing ACCEPTED and REJECTED rows are left untouched, so the patient stays
 * in control of the decision.
 */
export async function reconcileAccessOnConsultationStart({ doctorId, patientId, appointmentId }) {
  if (!appointmentId) return null;

  const access = await MedicalRecordAccess.findOne({
    where: { doctorId, patientId, appointmentId: Number(appointmentId) },
  });

  if (!access || access.status !== ACCESS_STATUS.PENDING) {
    return access;
  }

  const pendingRequests = await MedicalRecordAccess.count({
    where: { doctorId, patientId, status: ACCESS_STATUS.PENDING },
  });

  applyAccessDecision(access, ACCESS_STATUS.PENDING);
  access.respondedAt = null;
  await access.save();

  if (pendingRequests === 1) {
    const doctor = await User.findByPk(doctorId);
    const appointment = await Appointment.findByPk(appointmentId);
    await notifyMedicalRecordAccessRequested({ patientId, doctor, appointment });
  }

  return access;
}

/**
 * Patient side. Withdraws a doctor's standing authorization for their records.
 */
export async function revokeAccessForDoctor({ patientId, doctorId }) {
  const access = await MedicalRecordAccess.findOne({
    where: { patientId, doctorId, status: ACCESS_STATUS.ACCEPTED },
    include: accessRequestInclude,
    order: [["updatedAt", "DESC"]],
  });

  if (!access) {
    throw new AccessError(404, "No active authorization found for this doctor.");
  }

  applyAccessDecision(access, ACCESS_STATUS.REJECTED);
  await access.save();

  await notifyMedicalRecordAccessDecision({
    doctorId: access.doctorId,
    patient: access.patient,
    decision: ACCESS_STATUS.REJECTED,
    appointment: access.appointment,
  });

  return access;
}

/**
 * Returns the ACTIVE authorization for exactly this doctor, patient and
 * appointment, or null. Scoped strictly to one appointment so a grant can never
 * leak to another care relationship. Callers must still verify that the
 * authenticated doctor owns the appointment being consulted.
 *
 * Passing `appointmentId: undefined` means "no appointment filter" and is used
 * by relationship-level reads (e.g. the doctor's record library), not by the
 * consultation gates.
 */
export async function findAuthorizedAccess({ doctorId, patientId, appointmentId }) {
  const where = {
    doctorId,
    patientId,
    status: ACCESS_STATUS.ACCEPTED,
    revokedAt: null,
    authorizedAt: { [Op.ne]: null },
  };

  if (appointmentId !== undefined && appointmentId !== null) {
    where.appointmentId = Number(appointmentId);
  }

  const access = await MedicalRecordAccess.findOne({
    where,
    order: [["updatedAt", "DESC"]],
  });

  return ensureAuthorizedFlag(access);
}

function deny(appointment, reason) {
  return { authorized: false, access: null, appointment, reason };
}

/**
 * The single backend gate: may `doctorId` work on `patientId`'s medical record
 * for `appointmentId`?
 *
 * Every condition must hold - it does not rely on the frontend and it never
 * creates an authorization:
 *
 *   - the appointment exists and belongs to the authenticated doctor;
 *   - its patient is the patient whose record is being touched;
 *   - the appointment is IN_PROCESS (a CONFIRMED one is not enough);
 *   - an ACCEPTED, non-revoked authorization exists for that exact doctor,
 *     patient and appointment.
 *
 * Because the appointment id is required, the doctor's `patientId` is never
 * trusted on its own - a mismatching patient is rejected before the lookup.
 */
export async function resolveRecordAccess({ doctorId, patientId, appointmentId }) {
  if (!appointmentId) {
    throw new AccessError(400, "An appointment is required to access medical records.");
  }

  const appointment = await Appointment.findByPk(appointmentId);

  if (!appointment) {
    return deny(null, "appointment_not_found");
  }
  if (appointment.doctorId !== doctorId) {
    return deny(appointment, "not_assigned_to_appointment");
  }
  if (patientId && appointment.patientId !== patientId) {
    return deny(appointment, "patient_mismatch");
  }
  if (appointment.status !== RECORD_ACCESS_CONSULTATION_STATUS) {
    return deny(appointment, "consultation_not_in_process");
  }

  const access = await findAuthorizedAccess({
    doctorId: appointment.doctorId,
    patientId: appointment.patientId,
    appointmentId: appointment.id,
  });

  if (!access) {
    return deny(appointment, "no_authorization_for_appointment");
  }

  return { authorized: true, access, appointment, reason: null };
}

export async function countPendingRequests(patientId) {
  return MedicalRecordAccess.count({
    where: { patientId, status: ACCESS_STATUS.PENDING },
  });
}
