import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const HospitalMember = sequelize.define(
  "HospitalMember",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },

    hospitalId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },

    role: {
      type: DataTypes.ENUM(
        "admin",
        "doctor"
      ),
      allowNull: false,
    },

    status: {
      type: DataTypes.ENUM(
        "active",
        "inactive",
        "pending",
        "affiliation_pending",
        "affiliation_accepted",
        "affiliation_rejected",
        "invitation_pending",
        "invitation_accepted",
        "invitation_rejected"
      ),
      allowNull: false,
      defaultValue: "active",
    },

    department: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    invitedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    joinedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "hospital_members",
    timestamps: true,
  }
);

export default HospitalMember;