import Appointment from "../user/AppointmentModel.js";
import User from "../user/user.model.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import Availability from "../user/AvailabilityModel.js";
import { Op } from "sequelize";
import crypto from "crypto";

const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function getDayOfWeek(dateString) {
  const date = new Date(dateString + "T00:00:00");
  return DAYS_OF_WEEK[date.getDay() === 0 ? 6 : date.getDay() - 1];
}

function generateJitsiRoom(appointmentId) {
  const unique = crypto.randomBytes(4).toString("hex");
  return `clinic-appointment-${appointmentId}-${unique}`;
}

export const bookAppointment = async (req, res) => {
  try {
    const patientId = req.user.id;
    const {
      doctorId,
      hospitalId,
      appointmentDate,
      appointmentTime,
      endTime,
      reason,
      consultationType,
    } = req.body;

    if (!doctorId || !appointmentDate || !appointmentTime) {
      return res.status(400).json({
        success: false,
        message: "Doctor, appointment date and appointment time are required.",
      });
    }

    const normalizedType = consultationType === "online" ? "online" : "on_site";

    const doctor = await User.findOne({
      where: { id: doctorId, role: "doctor" },
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found.",
      });
    }

    let resolvedHospitalId = hospitalId;

    if (!resolvedHospitalId) {
      const membership = await HospitalMember.findOne({
        where: { userId: doctorId, role: "doctor" },
      });
      if (membership) {
        resolvedHospitalId = membership.hospitalId;
      }
    } else {
      const membership = await HospitalMember.findOne({
        where: { userId: doctorId, hospitalId: resolvedHospitalId, role: "doctor" },
      });
      if (!membership) {
        return res.status(400).json({
          success: false,
          message: "Doctor does not belong to the specified hospital.",
        });
      }
    }

    const dayOfWeek = getDayOfWeek(appointmentDate);

    const availability = await Availability.findOne({
      where: {
        doctorId,
        hospitalId: resolvedHospitalId,
        dayOfWeek,
        isAvailable: true,
        startTime: { [Op.lte]: appointmentTime },
        endTime: { [Op.gte]: endTime || appointmentTime },
      },
    });

    if (!availability) {
      return res.status(400).json({
        success: false,
        message: "The doctor is not available at the requested time.",
      });
    }

    const existingAppointment = await Appointment.findOne({
      where: {
        doctorId,
        appointmentDate,
        appointmentTime,
        status: ["pending", "confirmed"],
      },
    });

    if (existingAppointment) {
      return res.status(409).json({
        success: false,
        message: "This time slot is already booked.",
      });
    }

    const appointment = await Appointment.create({
      patientId,
      doctorId,
      hospitalId: resolvedHospitalId,
      appointmentDate,
      appointmentTime,
      endTime: endTime || null,
      reason: reason || null,
      consultationType: normalizedType,
      status: "pending",
    });

    if (normalizedType === "online") {
      const roomName = generateJitsiRoom(appointment.id);
      const domain = process.env.JITSI_DOMAIN || "https://meet.jit.si";
      appointment.jitsiRoomName = roomName;
      appointment.jitsiMeetingUrl = `${domain}/${roomName}`;
      await appointment.save();
    }

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully.",
      data: appointment,
    });
  } catch (error) {
    console.error("Book appointment error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while booking appointment.",
      error: error.message,
    });
  }
};

export const getAppointmentById = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId);
    const { id } = req.params;

    const appointment = await Appointment.findByPk(id, {
      include: [
        {
          model: User,
          as: "patient",
          attributes: ["id", "name", "email", "phone"],
        },
        {
          model: User,
          as: "doctor",
          attributes: ["id", "name", "email", "specialty"],
        },
      ],
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    const isPatient = appointment.patientId === userId;
    const isDoctor = appointment.doctorId === userId;

    if (!isPatient && !isDoctor) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this appointment.",
      });
    }

    return res.status(200).json({
      success: true,
      data: appointment,
    });
  } catch (error) {
    console.error("Get appointment by id error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};

export const getMyAppointments = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findByPk(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    let where = {};
    if (user.role === "doctor") {
      where.doctorId = userId;
    } else {
      where.patientId = userId;
    }

    const appointments = await Appointment.findAll({
      where,
      include: [
        {
          model: User,
          as: user.role === "doctor" ? "patient" : "doctor",
          attributes: ["id", "name", "email", "phone", "specialty"],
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
    console.error("Get my appointments error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};

export const getPatientAppointments = async (req, res) => {
  try {
    const { patientId } = req.params;

    const appointments = await Appointment.findAll({
      where: {
        patientId,
      },
      order: [
        ["appointmentDate", "ASC"],
        ["appointmentTime", "ASC"],
      ],
    });

    return res.status(200).json({
      message: "Patient appointments retrieved successfully.",
      appointments,
    });
  } catch (error) {
    console.error("Get patient appointments error:", error);

    return res.status(500).json({
      message: "Server error while retrieving appointments",
      error: error.message,
    });
  }
};

export const getDoctorAppointments = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const appointments = await Appointment.findAll({
      where: {
        doctorId,
      },
      order: [
        ["appointmentDate", "ASC"],
        ["appointmentTime", "ASC"],
      ],
    });

    return res.status(200).json({
      message: "Doctor appointments retrieved successfully.",
      appointments,
    });
  } catch (error) {
    console.error("Get doctor appointments error:", error);

    return res.status(500).json({
      message: "Server error while retrieving appointments",
      error: error.message,
    });
  }
};

export const updateAppointmentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowedStatuses = [
      "pending",
      "confirmed",
      "cancelled",
      "completed",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid appointment status",
      });
    }

    const appointment = await Appointment.findByPk(id);

    if (!appointment) {
      return res.status(404).json({
        message: "Appointment not found",
      });
    }

    appointment.status = status;
    await appointment.save();

    return res.status(200).json({
      message: "Appointment status updated successfully.",
      appointment,
    });
  } catch (error) {
    console.error("Update appointment status error:", error);

    return res.status(500).json({
      message: "Server error while updating appointment",
      error: error.message,
    });
  }
};
