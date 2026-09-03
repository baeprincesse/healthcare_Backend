import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.js";

const MedicalRecordAccess = sequelize.define(
  "MedicalRecordAccess",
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

    authorized: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    authorizedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    revokedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "medical_record_access",
    timestamps: true,
  }
);

export default MedicalRecordAccess;
