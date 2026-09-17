import Availability from "../user/AvailabilityModel.js";
import Appointment from "../user/AppointmentModel.js";
import { Op } from "sequelize";

const APPOINTMENT_DURATION_MINUTES = 30;

function timeToMinutes(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export async function getAvailableDates(doctorId, hospitalId) {
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];

  const availabilities = await Availability.findAll({
    where: {
      doctorId,
      hospitalId,
      isAvailable: true,
      date: { [Op.gte]: todayStr },
    },
    attributes: ["date"],
      order: [["date", "ASC"]],

  });

  const uniqueDates = [...new Set(availabilities.map((a) => a.date))];
  return uniqueDates;
}

export async function getAvailableSlots(doctorId, hospitalId, date) {
  const availabilities = await Availability.findAll({
    where: {
      doctorId,
      hospitalId,
      date,
      isAvailable: true,
    },
    order: [["startTime", "ASC"]],
  });

  if (availabilities.length === 0) return [];

  const activeAppointments = await Appointment.findAll({
    where: {
      doctorId,
      appointmentDate: date,
      status: { [Op.in]: ["DRAFT", "PENDING", "CONFIRMED", "RESCHEDULED", "REASSIGN", "IN_PROCESS"] },
    },
  });

  const slots = [];

  for (const avail of availabilities) {
    const startMin = timeToMinutes(avail.startTime);
    const endMin = timeToMinutes(avail.endTime);

    for (
      let cursor = startMin;
      cursor + APPOINTMENT_DURATION_MINUTES <= endMin;
      cursor += APPOINTMENT_DURATION_MINUTES
    ) {
      const slotStart = cursor;
      const slotEnd = cursor + APPOINTMENT_DURATION_MINUTES;

      const isOccupied = activeAppointments.some((apt) => {
        const aptStart = timeToMinutes(apt.appointmentTime);
        const aptEnd = timeToMinutes(apt.endTime || minutesToTime(aptStart + APPOINTMENT_DURATION_MINUTES));
        return slotStart < aptEnd && slotEnd > aptStart;
      });

      if (!isOccupied) {
        slots.push({
          startTime: minutesToTime(slotStart),
          endTime: minutesToTime(slotEnd),
        });
      }
    }
  }

  return slots;
}

export async function isSlotAvailable(doctorId, hospitalId, date, startTime, endTime) {
  const dayStart = new Date(`${date}T00:00:00`);
  if (dayStart < new Date(new Date().toISOString().split("T")[0] + "T00:00:00")) {
    return false;
  }

  const availabilities = await Availability.findAll({
    where: {
      doctorId,
      hospitalId,
      date,
      isAvailable: true,
    },
  });

  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime || minutesToTime(startMin + APPOINTMENT_DURATION_MINUTES));

  const withinAvailability = availabilities.some((avail) => {
    const availStart = timeToMinutes(avail.startTime);
    const availEnd = timeToMinutes(avail.endTime);
    return startMin >= availStart && endMin <= availEnd;
  });

  if (!withinAvailability) return false;

  const conflicting = await Appointment.findOne({
    where: {
      doctorId,
      appointmentDate: date,
      status: { [Op.in]: ["DRAFT", "PENDING", "CONFIRMED", "RESCHEDULED", "REASSIGN", "IN_PROCESS"] },
      [Op.or]: [
        {
          appointmentTime: { [Op.lt]: endTime || minutesToTime(endMin) },
          endTime: { [Op.gt]: startTime },
        },
      ],
    },
  });

  return !conflicting;
}
