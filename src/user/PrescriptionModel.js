import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.js";

const Prescription = sequelize.define(
  "Prescription",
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
      unique: true,
    },
    medicalRecordId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    prescriptionDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("ACTIVE", "HISTORICAL"),
      allowNull: false,
      defaultValue: "ACTIVE",
    },
  },
  {
    tableName: "prescriptions",
    timestamps: true,
  }
);

export default Prescription;
