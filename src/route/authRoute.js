import express from "express";
import registerUser,{getAll} from "../controllers/userController.js";
import { login } from "../controllers/LoginController.js";
import {
  getDoctorProfile,
  updateDoctorProfile,
} from "../controllers/userController.js";
import { requireAuth } from "../config/middleware.js";
// import { getUserById } from "../controllers/LoginController.js";

export const router = express.Router();

router.post("/register", registerUser);
router.get("/user",getAll);
router.post("/login",login);
router.get("/doctor/profile", requireAuth, getDoctorProfile);
router.put("/doctor/profile", requireAuth, updateDoctorProfile);
// router.get("/:id",getUserById)

export default router;
