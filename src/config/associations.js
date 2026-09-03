import User from "../user/user.model.js";
import Hospital from "../user/HospitalModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import Invitation from "../user/InvitationModel.js";
import Appointment from "../user/AppointmentModel.js";
import Notification from "../user/NotificationModel.js";
import MedicalRecordAccess from "../user/MedicalRecordAccessModel.js";
import MedicalRecord from "../user/MedicalRecordModel.js";
import Payment from "../user/PaymentModel.js";

export function initAssociations() {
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

  User.hasMany(MedicalRecord, { foreignKey: "patientId", as: "patientRecords" });
  MedicalRecord.belongsTo(User, { foreignKey: "patientId", as: "patient" });

  User.hasMany(MedicalRecord, { foreignKey: "doctorId", as: "doctorRecords" });
  MedicalRecord.belongsTo(User, { foreignKey: "doctorId", as: "doctor" });

  Appointment.hasMany(MedicalRecord, { foreignKey: "appointmentId", as: "medicalRecords" });
  MedicalRecord.belongsTo(Appointment, { foreignKey: "appointmentId", as: "appointment" });

  User.hasMany(Payment, { foreignKey: "patientId", as: "payments" });
  Payment.belongsTo(User, { foreignKey: "patientId", as: "patient" });

  Appointment.hasMany(Payment, { foreignKey: "appointmentId", as: "payments" });
  Payment.belongsTo(Appointment, { foreignKey: "appointmentId", as: "appointment" });
}
