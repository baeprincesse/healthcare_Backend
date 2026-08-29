import User from "../user/user.model.js";
import Hospital from "../user/HospitalModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import Invitation from "../user/InvitationModel.js";
import Appointment from "../user/AppointmentModel.js";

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
}
