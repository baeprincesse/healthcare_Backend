import express from "express";
import registerUser,{getAll} from "../controllers/userController.js";
import { login } from "../controllers/LoginController.js";
import {
  getDoctorProfile,
  updateDoctorProfile,
} from "../controllers/userController.js";
import { requireAuth, requireApprovedDoctor } from "../config/middleware.js";

export const router = express.Router();

router.post("/register", registerUser);
router.get("/user",getAll);
router.post("/login",login);
router.get("/doctor/profile", requireAuth, requireApprovedDoctor, getDoctorProfile);
router.put("/doctor/profile", requireAuth, requireApprovedDoctor, updateDoctorProfile);

export default router;
