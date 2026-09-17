import bcrypt from "bcrypt";
import dotenv from "dotenv";
import { sequelize } from "./config/db.js";
import User from "./user/user.model.js";

dotenv.config();

const createSystemAdmin = async () => {
  try {
    await sequelize.authenticate();

    console.log("Database connected.");

    const email = "systemadmin@medicare.com";
    const password = "Admin@123456";

    let admin = await User.findOne({
      where: { email },
    });

    if (admin) {
      const hashedPassword = await bcrypt.hash(password, 10);

      await admin.update({
        name: "System Administrator",
        phone: "+237600000000",
        password: hashedPassword,
        role: "SUPER_ADMINISTRATOR",
      });

      console.log("================================");
      console.log("SYSTEM ADMIN UPDATED");
      console.log("================================");
      console.log("Email:", email);
      console.log("Password:", password);
      console.log("Role:", admin.role);
      console.log("================================");

      process.exit(0);
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    admin = await User.create({
      name: "System Administrator",
      email,
      phone: "+237600000000",
      password: hashedPassword,
      role: "SUPER_ADMINISTRATOR",
    });

    console.log("================================");
    console.log("SYSTEM ADMIN CREATED");
    console.log("================================");
    console.log("Email:", email);
    console.log("Password:", password);
    console.log("Role:", admin.role);
    console.log("================================");

    process.exit(0);

  } catch (error) {
    console.error("ADMIN ERROR:", error);
    process.exit(1);
  }
};

createSystemAdmin();