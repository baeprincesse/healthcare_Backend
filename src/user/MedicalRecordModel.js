import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.js";
import {
  encryptMedicalRecord,
  isEncryptedValue,
  encryptText,
} from "../utils/encryption.js";

function encryptSensitiveFields(instance) {
  if (!instance || !instance.constructor || !instance.getDataValue) {
    return;
  }

  const payload = encryptMedicalRecord(instance.toJSON ? instance.toJSON() : instance);

  for (const field of [
    "diagnosis",
    "symptoms",
    "observations",
    "treatment",
    "prescription",
    "doctorNotes",
    "recommendations",
  ]) {
    const value = payload[field];
    if (value === null || value === undefined || value === "") {
      instance.setDataValue(field, value);
      continue;
    }

    if (!isEncryptedValue(value)) {
      instance.setDataValue(field, encryptText(value));
    } else {
      instance.setDataValue(field, value);
    }
  }
}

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
      allowNull: true,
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
    hooks: {
      beforeCreate: encryptSensitiveFields,
      beforeUpdate: encryptSensitiveFields,
    },
  }
);

export default MedicalRecord;
