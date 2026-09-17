import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.js";

const IaAnalysis = sequelize.define(
  "IaAnalysis",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    patientId: { type: DataTypes.INTEGER, allowNull: false },
    appointmentId: { type: DataTypes.INTEGER, allowNull: true },
    conversationId: { type: DataTypes.STRING(100), allowNull: true },
    symptoms: { type: DataTypes.TEXT, allowNull: false },
    aiAnalysis: { type: DataTypes.TEXT, allowNull: false },
    recommendations: { type: DataTypes.TEXT, allowNull: true },
    suggestedDoctors: { type: DataTypes.JSON, allowNull: true },
    modelUsed: { type: DataTypes.STRING(100), allowNull: true },
    status: { type: DataTypes.ENUM("COMPLETED", "FAILED"), allowNull: false, defaultValue: "COMPLETED" },
  },
  { tableName: "ia_analyses", timestamps: true }
);

export default IaAnalysis;