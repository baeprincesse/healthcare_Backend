import crypto from "crypto";

export function generateUniqueRoomName(appointmentId) {
  const unique = crypto.randomBytes(4).toString("hex");
  return `clinic-appointment-${appointmentId}-${unique}`;
}

export function buildJitsiMeetingUrl(roomName) {
  const domain = process.env.JITSI_DOMAIN || "https://meet.jit.si";
  return `${domain}/${roomName}`;
}
