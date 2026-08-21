// import jwt from "jsonwebtoken";
// import * as db from "./db.js";

// export function attachSocket(io) {
//   io.use((socket, next) => {
//     try {
//       const token = socket.handshake.auth?.token;
//       const payload = jwt.verify(token, process.env.JWT_SECRET);
//       socket.user = payload;
//       next();
//     } catch {
//       next(new Error("Authentication failed."));
//     }
//   });

//   io.on("connection", (socket) => {
//     // Join an appointment "room" — used for both chat and WebRTC signaling
//     socket.on("room:join", ({ roomCode }) => {
//       socket.join(roomCode);
//       socket.to(roomCode).emit("room:peer-joined", { name: socket.user.name, role: socket.user.role });
//     });

//     socket.on("room:leave", ({ roomCode }) => {
//       socket.leave(roomCode);
//       socket.to(roomCode).emit("room:peer-left", { name: socket.user.name });
//     });

//     // --- Chat ---
//     socket.on("chat:send", ({ appointmentId, roomCode, content }) => {
//       if (!content || !content.trim()) return;
//       const message = db.createMessage(appointmentId, socket.user.id, content);
//       io.to(roomCode).emit("chat:message", {
//         id: message.id,
//         content: message.content,
//         createdAt: message.createdAt,
//         sender: { id: socket.user.id, name: socket.user.name, role: socket.user.role },
//       });
//     });

//     // --- WebRTC signaling (relay only — peers negotiate directly) ---
//     socket.on("webrtc:offer", ({ roomCode, offer }) => {
//       socket.to(roomCode).emit("webrtc:offer", { offer, from: socket.id });
//     });
//     socket.on("webrtc:answer", ({ roomCode, answer }) => {
//       socket.to(roomCode).emit("webrtc:answer", { answer, from: socket.id });
//     });
//     socket.on("webrtc:ice-candidate", ({ roomCode, candidate }) => {
//       socket.to(roomCode).emit("webrtc:ice-candidate", { candidate, from: socket.id });
//     });
//     socket.on("webrtc:call-ended", ({ roomCode }) => {
//       socket.to(roomCode).emit("webrtc:call-ended");
//     });

//     socket.on("disconnect", () => {
//       // Rooms are cleaned up automatically by socket.io on disconnect.
//     });
//   });
// }
