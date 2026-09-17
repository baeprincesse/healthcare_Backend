import Hospital from "../user/HospitalModel.js";
import User from "../user/user.model.js";
import Appointment from "../user/AppointmentModel.js";
import MedicalRecord from "../user/MedicalRecordModel.js";
import Prescription from "../user/PrescriptionModel.js";
import { Op } from "sequelize";

const platformUserAttributes = [
  "id", "name", "email", "phone", "role", "specialty",
  "accountStatus", "consultationFee", "createdAt",
];

export const getPlatformOverview = async (req, res) => {
  try {
    const [hospitals, users, doctorsPending, appointments, records, prescriptions] = await Promise.all([
      Hospital.count(),
      User.count(),
      User.count({ where: { role: "DOCTOR", accountStatus: "PENDING_APPROVAL" } }),
      Appointment.count(),
      MedicalRecord.count(),
      Prescription.count(),
    ]);

    return res.status(200).json({
      success: true,
      data: { hospitals, users, doctorsPending, appointments, records, prescriptions, status: "Active" },
    });
  } catch (error) {
    console.error("Get platform overview error:", error);
    return res.status(500).json({ success: false, message: "Unable to load platform overview." });
  }
};

export const getAllHospitals = async (req, res) => {
  try {
    const hospitals = await Hospital.findAll({ order: [["createdAt", "DESC"]] });
    return res.status(200).json({ success: true, hospitals });
  } catch (error) {
    console.error("Get platform hospitals error:", error);
    return res.status(500).json({ success: false, message: "Unable to load hospitals." });
  }
};

export const getAllUsers = async (req, res) => {
  try {
    const users = await User.findAll({ attributes: platformUserAttributes, order: [["createdAt", "DESC"]] });
    return res.status(200).json({ success: true, users });
  } catch (error) {
    console.error("Get platform users error:", error);
    return res.status(500).json({ success: false, message: "Unable to load users." });
  }
};

export const getPlatformSettings = async (req, res) => {
  try {
    const [activeUsers, pendingHospitals] = await Promise.all([
      User.count({ where: { accountStatus: { [Op.ne]: "REJECTED" } } }),
      Hospital.count({ where: { status: "pending" } }),
    ]);
    return res.status(200).json({
      success: true,
      settings: {
        applicationName: process.env.APP_NAME || "MediCare",
        environment: process.env.NODE_ENV || "development",
        paymentMode: process.env.PAYMENT_SIMULATION === "true" ? "Simulation" : "CamPay",
        clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
        activeUsers,
        pendingHospitals,
      },
    });
  } catch (error) {
    console.error("Get platform settings error:", error);
    return res.status(500).json({ success: false, message: "Unable to load system settings." });
  }
};


// ==========================================
// GET PENDING HOSPITALS
// ==========================================

export const getPendingHospitals = async (
  req,
  res
) => {
  try {

    const hospitals = await Hospital.findAll({
      where: {
        status: "pending",
      },

      order: [
        ["createdAt", "DESC"],
      ],
    });

    return res.status(200).json({
      message:
        "Pending hospitals retrieved successfully",

      hospitals,
    });

  } catch (error) {

    console.error(
      "Get pending hospitals error:",
      error
    );

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};


// ==========================================
// APPROVE HOSPITAL
// ==========================================

export const approveHospital = async (
  req,
  res
) => {
  try {

    const { id } = req.params;

    const hospital =
      await Hospital.findByPk(id);

    if (!hospital) {
      return res.status(404).json({
        message: "Hospital not found",
      });
    }

    if (hospital.status === "approved") {
      return res.status(400).json({
        message:
          "Hospital is already approved",
      });
    }

    hospital.status = "approved";

    await hospital.save();

    if (hospital.createdBy) {
      await User.update(
        { accountStatus: "APPROVED" },
        { where: { id: hospital.createdBy, role: "HEAD_ADMINISTRATOR" } }
      );
    }

    return res.status(200).json({
      message:
        "Hospital approved successfully",

      hospital,
    });

  } catch (error) {

    console.error(
      "Approve hospital error:",
      error
    );

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};


// ==========================================
// REJECT HOSPITAL
// ==========================================

export const rejectHospital = async (
  req,
  res
) => {
  try {

    const { id } = req.params;

    const hospital =
      await Hospital.findByPk(id);

    if (!hospital) {
      return res.status(404).json({
        message: "Hospital not found",
      });
    }

    hospital.status = "rejected";

    await hospital.save();

    if (hospital.createdBy) {
      await User.update(
        { accountStatus: "REJECTED" },
        { where: { id: hospital.createdBy, role: "HEAD_ADMINISTRATOR" } }
      );
    }

    return res.status(200).json({
      message:
        "Hospital rejected successfully",

      hospital,
    });

  } catch (error) {

    console.error(
      "Reject hospital error:",
      error
    );

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { accountStatus } = req.body;
    const allowedStatuses = ["PENDING_APPROVAL", "APPROVED", "REJECTED"];

    if (!allowedStatuses.includes(accountStatus)) {
      return res.status(400).json({ success: false, message: "Invalid account status." });
    }
    if (Number(id) === req.user.id) {
      return res.status(400).json({ success: false, message: "You cannot change your own administrator account." });
    }

    const user = await User.findByPk(id);
    if (!user) return res.status(404).json({ success: false, message: "User not found." });
    if (!["DOCTOR", "HEAD_ADMINISTRATOR"].includes(user.role)) {
      return res.status(400).json({ success: false, message: "Account status management is only available for professional accounts." });
    }

    user.accountStatus = accountStatus;
    await user.save();

    if (user.role === "HEAD_ADMINISTRATOR") {
      await Hospital.update(
        { status: accountStatus === "APPROVED" ? "approved" : "rejected" },
        { where: { createdBy: user.id } }
      );
    }

    return res.status(200).json({ success: true, message: "User account status updated.", user });
  } catch (error) {
    console.error("Update platform user status error:", error);
    return res.status(500).json({ success: false, message: "Unable to update user status." });
  }
};