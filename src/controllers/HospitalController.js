import Hospital from "../user/HospitalModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import User from "../user/user.model.js";
import Appointment from "../user/AppointmentModel.js";
import { Op } from "sequelize";

export const searchHospitals = async (req, res) => {
  try {
    const { q } = req.query;

    if (!q || !q.trim()) {
      return res.status(200).json({
        success: true,
        data: [],
      });
    }

    const hospitals = await Hospital.findAll({
      where: {
        name: { [Op.like]: `%${q.trim()}%` },
        status: "approved",
      },
      attributes: ["id", "name", "city", "address"],
      limit: 20,
    });

    return res.status(200).json({
      success: true,
      data: hospitals,
    });
  } catch (error) {
    console.error("Search hospitals error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while searching hospitals.",
      error: error.message,
    });
  }
};

export const createHospital = async (req, res) => {
  try {
    const {
      name,
      address,
      phone,
      email,
      description,
    } = req.body;

    if (!name || !address) {
      return res.status(400).json({
        message: "Name and address are required",
      });
    }

    // The logged-in user is the creator
    const createdBy = req.user.id;

    // Create hospital
    const hospital = await Hospital.create({
      name,
      address,
      phone,
      email,
      description,
      createdBy,
      status: "pending",
    });

    // Creator automatically becomes hospital admin
    await HospitalMember.create({
      hospitalId: hospital.id,
      userId: createdBy,
      role: "admin",
    });

    return res.status(201).json({
      message:
        "Hospital created successfully and is pending approval",

      hospital,
    });

  } catch (error) {
    console.error(
      "Create hospital error:",
      error
    );

    return res.status(500).json({
      message:
        "Server error while creating hospital",

      error: error.message,
    });
  }
};
export const getMyHospital = async (req, res) => {
  try {
    const userId = req.user.id;

    const membership = await HospitalMember.findOne({
      where: { userId, role: "admin" },
    });

    if (!membership) {
      return res.status(200).json({
        exists: false,
        hospital: null,
      });
    }

    const hospital = await Hospital.findByPk(membership.hospitalId);

    if (!hospital) {
      return res.status(200).json({
        exists: false,
        hospital: null,
      });
    }

    return res.status(200).json({
      exists: true,
      hospital,
    });

  } catch (error) {
    console.error(
      "Get my hospital error:",
      error
    );

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const updateMyHospital = async (req, res) => {
  try {
    const userId = req.user.id;

    const membership = await HospitalMember.findOne({
      where: { userId, role: "admin" },
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "Only hospital administrators can update hospital information.",
      });
    }

    const hospital = await Hospital.findByPk(membership.hospitalId);

    if (!hospital) {
      return res.status(404).json({
        success: false,
        message: "Hospital not found.",
      });
    }

    const {
      name,
      address,
      city,
      phone,
      email,
      description,
      officialRegistrationNumber,
    } = req.body;

    if (officialRegistrationNumber !== undefined) {
      const regNumber = String(officialRegistrationNumber).trim();

      if (regNumber && regNumber !== hospital.officialRegistrationNumber) {
        if (regNumber.length < 3 || regNumber.length > 50) {
          return res.status(400).json({
            success: false,
            message: "Official hospital registration number must be between 3 and 50 characters.",
          });
        }

        const existing = await Hospital.findOne({
          where: {
            officialRegistrationNumber: regNumber,
            id: { [Op.ne]: hospital.id },
          },
        });
        if (existing) {
          return res.status(409).json({
            success: false,
            message: "A hospital with this registration number already exists.",
          });
        }
        hospital.officialRegistrationNumber = regNumber;
      }
    }

    if (name !== undefined) hospital.name = String(name).trim();
    if (address !== undefined) hospital.address = String(address).trim();
    if (city !== undefined) hospital.city = city ? String(city).trim() : null;
    if (phone !== undefined) hospital.phone = phone ? String(phone).trim() : null;
    if (email !== undefined) hospital.email = email ? String(email).trim() : null;
    if (description !== undefined)
      hospital.description = description ? String(description).trim() : null;

    await hospital.save();

    return res.status(200).json({
      success: true,
      message: "Hospital information updated successfully.",
      hospital,
    });
  } catch (error) {
    console.error("Update hospital error:", error);

    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        success: false,
        message: "A hospital with this registration number already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};

export const getMyHospitalStaff = async (req, res) => {
  try {
    const userId = req.user.id;

    const membership = await HospitalMember.findOne({
      where: { userId, role: "admin" },
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "Only hospital administrators can view staff.",
      });
    }

    const staff = await HospitalMember.findAll({
      where: { hospitalId: membership.hospitalId },
      include: [
        {
          model: User,
          as: "user",
          attributes: [
            "id",
            "name",
            "email",
            "phone",
            "specialty",
            "role",
          ],
        },
      ],
    });

    const data = staff.map((s) => ({
      id: s.user.id,
      name: s.user.name,
      email: s.user.email,
      phone: s.user.phone,
      specialty: s.user.specialty,
      memberRole: s.role,
      status: s.status,
      joinedAt: s.joinedAt,
    }));

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Get hospital staff error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};

export const getMyHospitalAppointments = async (req, res) => {
  try {
    const userId = req.user.id;

    const membership = await HospitalMember.findOne({
      where: { userId, role: "admin" },
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "Only hospital administrators can view hospital appointments.",
      });
    }

    const appointments = await Appointment.findAll({
      where: { hospitalId: membership.hospitalId },
      include: [
        {
          model: User,
          as: "patient",
          attributes: ["id", "name", "email", "phone"],
        },
        {
          model: User,
          as: "doctor",
          attributes: ["id", "name", "specialty"],
        },
      ],
      order: [
        ["appointmentDate", "DESC"],
        ["appointmentTime", "ASC"],
      ],
    });

    return res.status(200).json({
      success: true,
      data: appointments,
    });
  } catch (error) {
    console.error("Get hospital appointments error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};

export const getMyHospitalStats = async (req, res) => {
  try {
    const userId = req.user.id;

    const membership = await HospitalMember.findOne({
      where: { userId, role: "admin" },
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "Only hospital administrators can view stats.",
      });
    }

    const hospitalId = membership.hospitalId;

    const doctorsCount = await HospitalMember.count({
      where: { hospitalId, role: "doctor" },
    });

    const staffCount = await HospitalMember.count({
      where: { hospitalId },
    });

    const today = new Date().toISOString().split("T")[0];
    const appointmentsTodayCount = await Appointment.count({
      where: { hospitalId, appointmentDate: today },
    });

    const totalAppointmentsCount = await Appointment.count({
      where: { hospitalId },
    });

    return res.status(200).json({
      success: true,
      data: {
        doctors: doctorsCount,
        staff: staffCount,
        appointmentsToday: appointmentsTodayCount,
        totalAppointments: totalAppointmentsCount,
      },
    });
  } catch (error) {
    console.error("Get hospital stats error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};