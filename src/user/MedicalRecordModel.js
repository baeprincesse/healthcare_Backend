import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.js";

const MedicalRecord = sequelize.define(
  "MedicalRecord",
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

    appointmentId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    diagnosis: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    symptoms: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    observations: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    treatment: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    prescription: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    doctorNotes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    recommendations: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "medical_records",
    timestamps: true,
  }
);

export default MedicalRecord;
