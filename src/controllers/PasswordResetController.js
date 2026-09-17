import bcrypt from "bcrypt";
import crypto from "crypto";
import User from "../user/user.model.js";
import { sendPasswordResetEmail } from "../services/emailService.js";

const RESET_MESSAGE = "If an account with this email exists, a password reset link has been sent.";
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const RESET_REQUEST_COOLDOWN_MS = 60 * 1000;
const resetRequests = new Map();

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function getFrontendUrl() {
  if (process.env.FRONTEND_URL) return process.env.FRONTEND_URL.replace(/\/$/, "");
  const appUrl = (process.env.APP_URL || "http://localhost:5173").replace(/\/$/, "");
  return `${appUrl}/fronted/healthcare-appointment-platform`;
}

export async function forgotPassword(req, res) {
  const email = normalizeEmail(req.body?.email);

  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "Please enter a valid email address." });
  }

  const requestKey = email;
  const lastRequest = resetRequests.get(requestKey) || 0;
  if (Date.now() - lastRequest < RESET_REQUEST_COOLDOWN_MS) {
    return res.status(200).json({ message: RESET_MESSAGE });
  }
  resetRequests.set(requestKey, Date.now());

  try {
    const user = await User.findOne({ where: { email } });
    if (user) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      await user.update({
        resetPasswordToken: hashToken(rawToken),
        resetPasswordExpires: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      });

      const resetUrl = `${getFrontendUrl()}/reset-password/${rawToken}`;
      const emailResult = await sendPasswordResetEmail(user, resetUrl);
      if (!emailResult.success) {
        await user.update({
          resetPasswordToken: null,
          resetPasswordExpires: null,
        });
        resetRequests.delete(requestKey);
        console.error("Password reset token created, but email delivery failed.");
      }
    }

    return res.status(200).json({ message: RESET_MESSAGE });
  } catch (error) {
    console.error("Forgot password error:", error.message);
    return res.status(500).json({ message: "Something went wrong. Please try again later." });
  }
}

export async function resetPassword(req, res) {
  const token = typeof req.params.token === "string" ? req.params.token : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!token) {
    return res.status(400).json({ message: "This password reset link is invalid." });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters long." });
  }

  try {
    const user = await User.findOne({
      where: {
        resetPasswordToken: hashToken(token),
      },
    });

    if (!user) {
      return res.status(400).json({ message: "This password reset link is invalid." });
    }
    if (!user.resetPasswordExpires || new Date(user.resetPasswordExpires) <= new Date()) {
      return res.status(400).json({ message: "This password reset link has expired." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await user.update({
      password: hashedPassword,
      resetPasswordToken: null,
      resetPasswordExpires: null,
    });

    return res.status(200).json({ message: "Your password has been reset successfully." });
  } catch (error) {
    console.error("Reset password error:", error.message);
    return res.status(500).json({ message: "Something went wrong. Please try again later." });
  }
}