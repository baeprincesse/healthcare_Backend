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
      type: DataTypes.ENUM("on_site", "online"),
      allowNull: false,
      defaultValue: "on_site",
    },

    reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    status: {
      type: DataTypes.ENUM(
        "pending",
        "confirmed",
        "cancelled",
        "completed"
      ),
      defaultValue: "pending",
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
  },
  {
    tableName: "appointments",
    timestamps: true,
  }
);

export default Appointment;