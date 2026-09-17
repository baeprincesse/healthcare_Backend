import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.js";

const Payment = sequelize.define(
  "Payment",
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

    appointmentId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    amount: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    currency: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "XAF",
    },

    paymentMethod: {
      type: DataTypes.ENUM("MTN_MOMO", "ORANGE_MONEY"),
      allowNull: false,
    },

    transactionReference: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },

    providerReference: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    status: {
      type: DataTypes.ENUM("PENDING", "PROCESSING", "SUCCESS", "COMPLETED", "FAILED", "EXPIRED"),
      defaultValue: "PENDING",
      allowNull: false,
    },

    paidAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    failureReason: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  },
  {
    tableName: "payments",
    timestamps: true,
  }
);

export default Payment;
