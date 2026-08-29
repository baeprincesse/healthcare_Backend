import Availability from "../user/AvailabilityModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import { Op } from "sequelize";

// =====================================
// CREATE DOCTOR AVAILABILITY
// =====================================
export const createAvailability = async (req, res) => {
  try {
    const {
      doctorId,
      hospitalId,
      dayOfWeek,
      startTime,
      endTime,
      consultationType,
    } = req.body;

    if (
      !doctorId ||
      !hospitalId ||
      !dayOfWeek ||
      !startTime ||
      !endTime ||
      !consultationType
    ) {
      return res.status(400).json({
        message: "All availability fields are required",
      });
    }

    // Check that the user is actually a doctor
    const doctor = await HospitalMember.findOne({
      where: {
        userId: doctorId,
        hospitalId,
        role: "doctor",
      },
    });

    if (!doctor) {
      return res.status(404).json({
        message: "Doctor not found in this hospital",
      });
    }

    // Check that start time is before end time
    if (startTime >= endTime) {
      return res.status(400).json({
        message: "Start time must be before end time",
      });
    }

    // Check overlapping availability
    const existingAvailability = await Availability.findOne({
      where: {
        doctorId,
        hospitalId,
        dayOfWeek,
        consultationType,
        isAvailable: true,
        [Op.or]: [
          {
            startTime: {
              [Op.lt]: endTime,
            },
            endTime: {
              [Op.gt]: startTime,
            },
          },
        ],
      },
    });

    if (existingAvailability) {
      return res.status(409).json({
        message:
          "Doctor already has availability during this period",
      });
    }

    const availability = await Availability.create({
      doctorId,
      hospitalId,
      dayOfWeek,
      startTime,
      endTime,
      consultationType,
      isAvailable: true,
    });

    return res.status(201).json({
      message: "Doctor availability created successfully",
      availability,
    });
  } catch (error) {
    console.error("Create availability error:", error);

    return res.status(500).json({
      message: "Server error while creating availability",
      error: error.message,
    });
  }
};

// =====================================
// GET DOCTOR AVAILABILITY
// =====================================
export const getDoctorAvailability = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const availability = await Availability.findAll({
      where: {
        doctorId,
        isAvailable: true,
      },
      order: [
        ["dayOfWeek", "ASC"],
        ["startTime", "ASC"],
      ],
    });

    return res.status(200).json({
      message: "Doctor availability retrieved successfully",
      availability,
    });
  } catch (error) {
    console.error("Get availability error:", error);

    return res.status(500).json({
      message: "Server error while retrieving availability",
      error: error.message,
    });
  }
};

// =====================================
// DELETE AVAILABILITY
// =====================================
export const deleteAvailability = async (req, res) => {
  try {
    const { id } = req.params;

    const availability = await Availability.findByPk(id);

    if (!availability) {
      return res.status(404).json({
        message: "Availability not found",
      });
    }

    await availability.destroy();

    return res.status(200).json({
      message: "Availability deleted successfully",
    });
  } catch (error) {
    console.error("Delete availability error:", error);

    return res.status(500).json({
      message: "Server error while deleting availability",
      error: error.message,
    });
  }
};