import { Sequelize } from "sequelize";

export const sequelize = new Sequelize("healthcare", "root", "", {
  host: "localhost",
  dialect: "mysql",
});
 export const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log("Database connection has been established successfully.");
  } catch (error) {
    console.error("Unable to connect to the database:", error);
  }
};

export default sequelize;