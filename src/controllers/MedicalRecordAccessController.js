import MedicalRecordAccess from "../user/MedicalRecordAccessModel.js";
import User from "../user/user.model.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import Hospital from "../user/HospitalModel.js";
import Appointment from "../user/AppointmentModel.js";

export const getPatientAccessRequests = async (req, res) => {
  try {
    const patientId = req.user.id;

    const accesses = await MedicalRecordAccess.findAll({
      where: { patientId },
      include: [
        {
          model: User,
          as: "doctor",
          attributes: ["id", "name", "email", "specialty", "professionalRegistrationNumber"],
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
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      message: "Medical record accesses retrieved successfully",
      accesses,
    });
  } catch (error) {
    console.error("Get patient access requests error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const authorizeDoctor = async (req, res) => {
  try {
    const patientId = req.user.id;
    const { doctorId } = req.params;

    const doctor = await User.findByPk(doctorId);
    if (!doctor || doctor.role !== "doctor") {
      return res.status(404).json({
        message: "Doctor not found",
      });
    }

    let access = await MedicalRecordAccess.findOne({
      where: { patientId, doctorId },
    });

    if (access) {
      access.authorized = true;
      access.authorizedAt = new Date();
      access.revokedAt = null;
      await access.save();
    } else {
      access = await MedicalRecordAccess.create({
        patientId,
        doctorId,
        authorized: true,
        authorizedAt: new Date(),
      });
    }

    return res.status(200).json({
      message: "Doctor authorized successfully",
      access,
    });
  } catch (error) {
    console.error("Authorize doctor error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const revokeDoctor = async (req, res) => {
  try {
    const patientId = req.user.id;
    const { doctorId } = req.params;

    const access = await MedicalRecordAccess.findOne({
      where: { patientId, doctorId },
    });

    if (!access) {
      return res.status(404).json({
        message: "Access record not found",
      });
    }

    access.authorized = false;
    access.revokedAt = new Date();
    await access.save();

    return res.status(200).json({
      message: "Doctor access revoked successfully",
      access,
    });
  } catch (error) {
    console.error("Revoke doctor error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const checkAccess = async (req, res) => {
  try {
    const patientId = req.user.id;
    const { doctorId } = req.params;

    const access = await MedicalRecordAccess.findOne({
      where: { patientId, doctorId, authorized: true },
    });

    return res.status(200).json({
      hasAccess: !!access,
      access,
    });
  } catch (error) {
    console.error("Check access error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const getAuthorizedDoctors = async (req, res) => {
  try {
    const patientId = req.user.id;

    const accesses = await MedicalRecordAccess.findAll({
      where: { patientId, authorized: true },
      include: [
        {
          model: User,
          as: "doctor",
          attributes: ["id", "name", "email", "specialty", "professionalRegistrationNumber"],
        },
      ],
    });

    return res.status(200).json({
      message: "Authorized doctors retrieved successfully",
      doctors: accesses.map((a) => a.doctor),
    });
  } catch (error) {
    console.error("Get authorized doctors error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const requestAccess = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { patientId } = req.body;

    const patient = await User.findByPk(patientId);
    if (!patient || patient.role !== "patient") {
      return res.status(404).json({
        message: "Patient not found",
      });
    }

    let access = await MedicalRecordAccess.findOne({
      where: { patientId, doctorId },
    });

    if (!access) {
      access = await MedicalRecordAccess.create({
        patientId,
        doctorId,
        authorized: false,
      });
    }

    return res.status(200).json({
      message: "Access request created",
      access,
    });
  } catch (error) {
    console.error("Request access error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const getDoctorPatients = async (req, res) => {
  try {
    const doctorId = req.user.id;

    const appointments = await Appointment.findAll({
      where: { doctorId },
      include: [
        {
          model: User,
          as: "patient",
          attributes: ["id", "name", "email", "phone"],
        },
      ],
      order: [["appointmentDate", "DESC"]],
    });

    const patientMap = new Map();
    for (const apt of appointments) {
      if (apt.patient && !patientMap.has(apt.patient.id)) {
        patientMap.set(apt.patient.id, {
          ...apt.patient.toJSON(),
          lastAppointment: apt.appointmentDate,
          appointmentId: apt.id,
        });
      }
    }

    const patientIds = Array.from(patientMap.keys());

    const accesses = await MedicalRecordAccess.findAll({
      where: { doctorId, patientId: patientIds },
    });

    const accessMap = new Map();
    for (const access of accesses) {
      accessMap.set(access.patientId, access);
    }

    const patients = Array.from(patientMap.values()).map((p) => ({
      ...p,
      accessStatus: accessMap.has(p.id) ? accessMap.get(p.id).authorized : null,
      accessId: accessMap.has(p.id) ? accessMap.get(p.id).id : null,
    }));

    return res.status(200).json({
      message: "Patients retrieved successfully",
      patients,
    });
  } catch (error) {
    console.error("Get doctor patients error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};
