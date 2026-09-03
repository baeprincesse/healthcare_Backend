import express from "express";
import { requireAuth } from "../config/middleware.js";
import {
  getUserNotifications,
  markAsRead,
  markAllAsRead,
} from "../controllers/NotificationController.js";

export const router = express.Router();

router.get("/", requireAuth, getUserNotifications);
router.patch("/:id/read", requireAuth, markAsRead);
router.patch("/read-all", requireAuth, markAllAsRead);

export default router;
