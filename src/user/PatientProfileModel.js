import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.js";

const PatientProfile = sequelize.define(
  "PatientProfile",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
    },
    dateOfBirth: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    sex: {
      type: DataTypes.ENUM("MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"),
      allowNull: true,
    },
    bloodGroup: {
      type: DataTypes.ENUM("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "UNKNOWN"),
      allowNull: true,
    },
    familyMedicalHistory: { type: DataTypes.TEXT, allowNull: true },
    allergies: { type: DataTypes.TEXT, allowNull: true },
    existingConditions: { type: DataTypes.TEXT, allowNull: true },
    currentMedications: { type: DataTypes.TEXT, allowNull: true },
    otherHealthInformation: { type: DataTypes.TEXT, allowNull: true },
  },
  {
    tableName: "patient_profiles",
    timestamps: true,
  }
);

export default PatientProfile;