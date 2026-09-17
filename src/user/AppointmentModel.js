import { DataTypes } from "sequelize";
import Sequelize from "../config/db.js";

const Appointment = Sequelize.define(
  "Appointment",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    patientId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    doctorId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    hospitalId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    appointmentDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },

    appointmentTime: {
      type: DataTypes.TIME,
      allowNull: false,
    },

    endTime: {
      type: DataTypes.TIME,
      allowNull: true,
    },

    consultationType: {
      type: DataTypes.ENUM("ONLINE", "ON_SITE"),
      allowNull: false,
      defaultValue: "ON_SITE",
    },

    reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    status: {
      type: DataTypes.ENUM(
        "DRAFT",
        "PENDING",
        "DISAPPROVED",
        "CONFIRMED",
        "RESCHEDULED",
        "REASSIGN",
        "IN_PROCESS",
        "TERMINATED",
        "NO_SHOW"
      ),
      defaultValue: "DRAFT",
      allowNull: false,
    },

    jitsiRoomName: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    jitsiMeetingUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    startedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    terminatedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    consultationFee: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },

    paymentStatus: {
      type: DataTypes.ENUM("PENDING", "PAID", "FAILED", "REFUNDED"),
      defaultValue: "PENDING",
      allowNull: false,
    },

    paymentReference: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },
  },
  {
    tableName: "appointments",
    timestamps: true,
  }
);

export default Appointment;
