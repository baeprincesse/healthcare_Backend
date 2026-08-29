import User from "../user/user.model.js";
import Hospital from "../user/HospitalModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import Availability from "../user/AvailabilityModel.js";
import Appointment from "../user/AppointmentModel.js";
import { Op } from "sequelize";

const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export const getAllDoctors = async (req, res) => {
  try {
    const members = await HospitalMember.findAll({
      where: { role: "doctor" },
      include: [
        {
          model: User,
          as: "user",
          where: { role: "doctor" },
          attributes: [
            "id",
            "name",
            "email",
            "specialty",
            "professionalRegistrationNumber",
          ],
        },
        {
          model: Hospital,
          as: "hospital",
          attributes: ["id", "name", "city"],
        },
      ],
    });

    const doctors = members.map((m) => ({
      id: m.user.id,
      name: m.user.name,
      email: m.user.email,
      specialty: m.user.specialty,
      hospital: m.hospital
        ? { id: m.hospital.id, name: m.hospital.name, city: m.hospital.city }
        : null,
      hospitalMemberId: m.id,
    }));

    return res.status(200).json({
      success: true,
      data: doctors,
    });
  } catch (error) {
    console.error("Get all doctors error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching doctors.",
      error: error.message,
    });
  }
};

export const getDoctorById = async (req, res) => {
  try {
    const { id } = req.params;

    const member = await HospitalMember.findOne({
      where: { userId: id, role: "doctor" },
      include: [
        {
          model: User,
          as: "user",
          attributes: [
            "id",
            "name",
            "email",
            "specialty",
            "professionalRegistrationNumber",
          ],
        },
        {
          model: Hospital,
          as: "hospital",
          attributes: ["id", "name", "city"],
        },
      ],
    });

    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found.",
      });
    }

    const doctor = {
      id: member.user.id,
      name: member.user.name,
      email: member.user.email,
      specialty: member.user.specialty,
      hospital: member.hospital
        ? { id: member.hospital.id, name: member.hospital.name, city: member.hospital.city }
        : null,
    };

    return res.status(200).json({
      success: true,
      data: doctor,
    });
  } catch (error) {
    console.error("Get doctor by id error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};

export const getMyAvailability = async (req, res) => {
  try {
    const doctorId = req.user.id;

    const availability = await Availability.findAll({
      where: { doctorId, isAvailable: true },
      order: [
        ["dayOfWeek", "ASC"],
        ["startTime", "ASC"],
      ],
    });

    return res.status(200).json({
      success: true,
      data: availability,
    });
  } catch (error) {
    console.error("Get my availability error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};

export const createAvailability = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { hospitalId, dayOfWeek, startTime, endTime, consultationType } = req.body;

    if (!hospitalId || !dayOfWeek || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: "Hospital, day, start time and end time are required.",
      });
    }

    if (!DAYS_OF_WEEK.includes(dayOfWeek)) {
      return res.status(400).json({
        success: false,
        message: "Invalid day of week.",
      });
    }

    if (startTime >= endTime) {
      return res.status(400).json({
        success: false,
        message: "Start time must be before end time.",
      });
    }

    const membership = await HospitalMember.findOne({
      where: { userId: doctorId, hospitalId, role: "doctor" },
    });

    if (!membership) {
      return res.status(403).json({
        success: false,
        message: "You are not associated with this hospital.",
      });
    }

    const overlapping = await Availability.findOne({
      where: {
        doctorId,
        hospitalId,
        dayOfWeek,
        consultationType: consultationType || "on_site",
        isAvailable: true,
        [Op.or]: [
          {
            startTime: { [Op.lt]: endTime },
            endTime: { [Op.gt]: startTime },
          },
        ],
      },
    });

    if (overlapping) {
      return res.status(409).json({
        success: false,
        message: "Availability overlaps with an existing schedule.",
      });
    }

    const availability = await Availability.create({
      doctorId,
      hospitalId,
      dayOfWeek,
      startTime,
      endTime,
      consultationType: consultationType || "on_site",
      isAvailable: true,
    });

    return res.status(201).json({
      success: true,
      message: "Availability created successfully.",
      data: availability,
    });
  } catch (error) {
    console.error("Create availability error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};

export const deleteAvailability = async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { id } = req.params;

    const availability = await Availability.findOne({
      where: { id, doctorId },
    });

    if (!availability) {
      return res.status(404).json({
        success: false,
        message: "Availability not found.",
      });
    }

    await availability.destroy();

    return res.status(200).json({
      success: true,
      message: "Availability deleted successfully.",
    });
  } catch (error) {
    console.error("Delete availability error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};

export const getDoctorAppointments = async (req, res) => {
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
      order: [
        ["appointmentDate", "ASC"],
        ["appointmentTime", "ASC"],
      ],
    });

    return res.status(200).json({
      success: true,
      data: appointments,
    });
  } catch (error) {
    console.error("Get doctor appointments error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};
