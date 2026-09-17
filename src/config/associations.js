import User from "../user/user.model.js";
import Hospital from "../user/HospitalModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import Invitation from "../user/InvitationModel.js";
import Appointment from "../user/AppointmentModel.js";
import Notification from "../user/NotificationModel.js";
import MedicalRecordAccess from "../user/MedicalRecordAccessModel.js";
import MedicalRecord from "../user/MedicalRecordModel.js";
import Payment from "../user/PaymentModel.js";
import Prescription from "../user/PrescriptionModel.js";
import PrescriptionItem from "../user/PrescriptionItemModel.js";
import PatientProfile from "../user/PatientProfileModel.js";
import IaAnalysis from "../user/IaAnalysisModel.js";

export function initAssociations() {
  if (globalThis.__associationsInitialized) return;
  globalThis.__associationsInitialized = true;

  User.hasMany(Hospital, { foreignKey: "createdBy", as: "createdHospitals" });
  Hospital.belongsTo(User, { foreignKey: "createdBy", as: "creator" });

  Hospital.hasMany(HospitalMember, { foreignKey: "hospitalId", as: "members" });
  HospitalMember.belongsTo(Hospital, { foreignKey: "hospitalId", as: "hospital" });

  User.hasMany(HospitalMember, { foreignKey: "userId", as: "memberships" });
  HospitalMember.belongsTo(User, { foreignKey: "userId", as: "user" });

  Hospital.hasMany(Invitation, { foreignKey: "hospitalId", as: "invitations" });
  Invitation.belongsTo(Hospital, { foreignKey: "hospitalId", as: "hospital" });

  User.hasMany(Appointment, { foreignKey: "patientId", as: "patientAppointments" });
  Appointment.belongsTo(User, { foreignKey: "patientId", as: "patient" });

  User.hasMany(Appointment, { foreignKey: "doctorId", as: "doctorAppointments" });
  Appointment.belongsTo(User, { foreignKey: "doctorId", as: "doctor" });

  User.hasMany(Notification, { foreignKey: "userId", as: "notifications" });
  Notification.belongsTo(User, { foreignKey: "userId", as: "user" });

  User.hasMany(MedicalRecordAccess, { foreignKey: "patientId", as: "grantedAccesses" });
  MedicalRecordAccess.belongsTo(User, { foreignKey: "patientId", as: "patient" });

  User.hasMany(MedicalRecordAccess, { foreignKey: "doctorId", as: "receivedAccesses" });
  MedicalRecordAccess.belongsTo(User, { foreignKey: "doctorId", as: "doctor" });

  Appointment.hasMany(MedicalRecordAccess, { foreignKey: "appointmentId", as: "accessGrants" });
  MedicalRecordAccess.belongsTo(Appointment, { foreignKey: "appointmentId", as: "appointment" });

  User.hasMany(MedicalRecord, { foreignKey: "patientId", as: "patientRecords" });
  MedicalRecord.belongsTo(User, { foreignKey: "patientId", as: "patient" });

  User.hasOne(PatientProfile, { foreignKey: "userId", as: "healthProfile" });
  PatientProfile.belongsTo(User, { foreignKey: "userId", as: "user" });

  User.hasMany(IaAnalysis, { foreignKey: "patientId", as: "iaAnalyses" });
  IaAnalysis.belongsTo(User, { foreignKey: "patientId", as: "patient" });
  Appointment.hasMany(IaAnalysis, { foreignKey: "appointmentId", as: "iaAnalyses" });
  IaAnalysis.belongsTo(Appointment, { foreignKey: "appointmentId", as: "appointment" });

  User.hasMany(MedicalRecord, { foreignKey: "doctorId", as: "doctorRecords" });
  MedicalRecord.belongsTo(User, { foreignKey: "doctorId", as: "doctor" });

  Appointment.hasMany(MedicalRecord, { foreignKey: "appointmentId", as: "medicalRecords" });
  MedicalRecord.belongsTo(Appointment, { foreignKey: "appointmentId", as: "appointment" });

  User.hasMany(Payment, { foreignKey: "patientId", as: "payments" });
  Payment.belongsTo(User, { foreignKey: "patientId", as: "patient" });

  Appointment.hasMany(Payment, { foreignKey: "appointmentId", as: "payments" });
  Payment.belongsTo(Appointment, { foreignKey: "appointmentId", as: "appointment" });

  User.hasMany(Prescription, { foreignKey: "patientId", as: "patientPrescriptions" });
  User.hasMany(Prescription, { foreignKey: "doctorId", as: "doctorPrescriptions" });
  Prescription.belongsTo(User, { foreignKey: "patientId", as: "patient" });
  Prescription.belongsTo(User, { foreignKey: "doctorId", as: "doctor" });
  Appointment.hasOne(Prescription, { foreignKey: "appointmentId", as: "prescription" });
  Prescription.belongsTo(Appointment, { foreignKey: "appointmentId", as: "appointment" });
  MedicalRecord.hasOne(Prescription, { foreignKey: "medicalRecordId", as: "structuredPrescription" });
  Prescription.belongsTo(MedicalRecord, { foreignKey: "medicalRecordId", as: "medicalRecord" });
  Prescription.hasMany(PrescriptionItem, { foreignKey: "prescriptionId", as: "items", onDelete: "CASCADE" });
  PrescriptionItem.belongsTo(Prescription, { foreignKey: "prescriptionId", as: "prescription" });
}
