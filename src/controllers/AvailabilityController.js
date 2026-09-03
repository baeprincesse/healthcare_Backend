import Availability from "../user/AvailabilityModel.js";
import Appointment from "../user/AppointmentModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import { Op } from "sequelize";
import {
  getAvailableDates,
  getAvailableSlots,
  isSlotAvailable,
} from "../services/slotService.js";

// =====================================
// CREATE AVAILABILITY (doctor)
// =====================================
export const createAvailability = async (req, res) => {
  try {
    const { hospitalId, date, startTime, endTime } = req.body;
    const doctorId = req.user.id;

    if (!hospitalId || !date || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: "Hospital, date, start time and end time are required.",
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
        date,
        isAvailable: true,
        startTime: { [Op.lt]: endTime },
        endTime: { [Op.gt]: startTime },
      },
    });

    if (overlapping) {
      return res.status(409).json({
        success: false,
        message: "This availability overlaps with an existing entry for this date.",
      });
    }

    const availability = await Availability.create({
      doctorId,
      hospitalId,
      date,
      startTime,
      endTime,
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
      message: "Server error while creating availability.",
    });
  }
};

// =====================================
// GET DOCTOR'S OWN AVAILABILITY
// =====================================
export const getMyAvailability = async (req, res) => {
  try {
    const doctorId = req.user.id;

    const availability = await Availability.findAll({
      where: { doctorId, isAvailable: true },
      order: [
        ["date", "ASC"],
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
      message: "Server error while retrieving availability.",
    });
  }
};

// =====================================
// GET AVAILABLE DATES FOR A DOCTOR (patient view)
// =====================================
export const getDoctorAvailableDates = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { hospitalId } = req.query;

    const dates = await getAvailableDates(doctorId, hospitalId);

    return res.status(200).json({
      success: true,
      data: dates,
    });
  } catch (error) {
    console.error("Get available dates error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while retrieving available dates.",
    });
  }
};

// =====================================
// GET AVAILABLE SLOTS FOR A DOCTOR ON A DATE
// =====================================
export const getDoctorAvailableSlots = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { hospitalId, date } = req.query;

    if (!date) {
      return res.status(400).json({
        success: false,
        message: "Date is required.",
      });
    }

    const slots = await getAvailableSlots(doctorId, hospitalId, date);

    return res.status(200).json({
      success: true,
      data: slots,
    });
  } catch (error) {
    console.error("Get available slots error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while retrieving available slots.",
    });
  }
};

// =====================================
// DELETE AVAILABILITY
// =====================================
export const deleteAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const doctorId = req.user.id;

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
      message: "Server error while deleting availability.",
    });
  }
};
