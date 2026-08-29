import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const Invitation = sequelize.define(
  "Invitation",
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

    email: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    role: {
      type: DataTypes.ENUM(
        "doctor",
        "secretary",
        "admin"
      ),
      allowNull: false,
    },

    department: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    status: {
      type: DataTypes.ENUM(
        "pending",
        "accepted",
        "rejected"
      ),
      defaultValue: "pending",
      allowNull: false,
    },
  },
  {
    tableName: "invitations",
    timestamps: true,
  }
);

export default Invitation;