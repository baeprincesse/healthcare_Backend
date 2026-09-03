import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.js";

const User = sequelize.define(
  "User",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },

    phone: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    password: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    role: {
  type: DataTypes.ENUM(
    "patient",
    "doctor",
    "hospital_admin",
    "secretary",
    "system_admin"
  ),
  allowNull: false,
  defaultValue: "patient",
    },

    specialty: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    professionalRegistrationNumber: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },

    accountStatus: {
      type: DataTypes.ENUM("PENDING_APPROVAL", "APPROVED", "REJECTED"),
      allowNull: true,
      defaultValue: null,
    },

    consultationFee: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 5000,
    },
  },
  {
    tableName: "users",
    timestamps: true,
  }
);

export default User;