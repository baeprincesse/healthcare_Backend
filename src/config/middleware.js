import jwt from "jsonwebtoken";
import User from "../user/user.model.js";
import PatientProfile from "../user/PatientProfileModel.js";

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Missing or invalid authorization header.",
    });
  }

  const token = header.split(" ")[1];

  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    req.user = payload;

    next();

  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token.",
    });
  }
}


export function requireRole(...roles) {
  return (req, res, next) => {

    if (
      !req.user ||
      !roles.includes(req.user.role)
    ) {
      return res.status(403).json({
        message: "You do not have permission to do this.",
      });
    }

    next();
  };
}

export async function requirePatientCapability(req, res, next) {
  try {
    if (req.user?.role === "PATIENT") return next();
    const profile = await PatientProfile.findOne({ where: { userId: req.user?.id } });
    if (!profile) return res.status(403).json({ message: "A patient profile is required for this action." });
    return next();
  } catch (error) {
    console.error("Patient capability check error:", error.message);
    return res.status(500).json({ message: "Unable to verify patient access." });
  }
}

export const requireApprovedDoctor = async (req, res, next) => {
  try {
    if (!req.user || req.user.role !== "DOCTOR") {
      return res.status(403).json({
        message: "Only doctors can access this resource.",
      });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    if (user.accountStatus === "REJECTED") {
      return res.status(403).json({
        message: "Your doctor account has been rejected by the System Administrator.",
        accountStatus: user.accountStatus,
      });
    }

    if (user.accountStatus !== "APPROVED") {
      return res.status(403).json({
        message: "Your doctor account is awaiting System Administrator approval.",
        accountStatus: user.accountStatus || "PENDING_APPROVAL",
      });
    }

    next();
  } catch (error) {
    console.error("requireApprovedDoctor error:", error);
    return res.status(500).json({
      message: "Server error.",
      error: error.message,
    });
  }
};