import jwt from "jsonwebtoken";
import { getNotificationsForUser } from "../services/notificationService.js";

export function initNotificationSocket(io) {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error("Authentication token required"));
    }

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = payload.id;
      socket.userRole = payload.role;
      next();
    } catch (error) {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.userId;
    socket.join(`user_${userId}`);

    try {
      const notifications = await getNotificationsForUser(userId);
      const unread = notifications.filter((n) => !n.isRead);
      if (unread.length > 0) {
        socket.emit("notifications:initial", unread);
      }
    } catch (error) {
      console.error("Error loading initial notifications:", error.message);
    }

    socket.on("disconnect", () => {
      // cleanup handled automatically by Socket.IO
    });
  });
}
