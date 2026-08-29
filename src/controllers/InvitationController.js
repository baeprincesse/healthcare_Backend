import Invitation from "../user/InvitationModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import User from "../user/user.model.js";

// ===============================
// CREATE INVITATION
// ===============================
export const createInvitation = async (req, res) => {
  try {
    const {
      hospitalId,
      email,
    //   role,
      department,
    } = req.body;

    if (!hospitalId || !email || !role) {
      return res.status(400).json({
        message: "Hospital, email and role are required",
      });
    }

    const allowedRoles = [
      "doctor",
      "secretary",
      "admin",
    ];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: "Invalid role",
      });
    }

    // Check if user exists
    const user = await User.findOne({
      where: { email },
    });

    if (!user) {
      return res.status(404).json({
        message:
          "No user found with this email. The user must create an account first.",
      });
    }

    // Check if user is already a member
    const existingMember = await HospitalMember.findOne({
      where: {
        hospitalId,
        userId: user.id,
      },
    });

    if (existingMember) {
      return res.status(409).json({
        message: "This user is already a member of this hospital",
      });
    }

    // Create invitation
    const invitation = await Invitation.create({
      hospitalId,
      email,
    //   role,
      department: department || null,
      status: "pending",
    });

    return res.status(201).json({
      message: "Invitation created successfully",
      invitation,
    });
  } catch (error) {
    console.error("Create invitation error:", error);

    return res.status(500).json({
      message: "Server error while creating invitation",
      error: error.message,
    });
  }
};


// ===============================
// ACCEPT INVITATION
// ===============================
export const acceptInvitation = async (req, res) => {
  try {
    const { invitationId, userId } = req.body;

    if (!invitationId || !userId) {
      return res.status(400).json({
        message: "Invitation ID and user ID are required",
      });
    }

    // Find invitation
    const invitation = await Invitation.findByPk(invitationId);

    if (!invitation) {
      return res.status(404).json({
        message: "Invitation not found",
      });
    }

    if (invitation.status !== "pending") {
      return res.status(400).json({
        message: "This invitation is no longer pending",
      });
    }

    // Find user
    const user = await User.findByPk(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Make sure the email matches
    if (user.email !== invitation.email) {
      return res.status(403).json({
        message:
          "This invitation was not sent to this user's email",
      });
    }

    // Create hospital membership
    const member = await HospitalMember.create({
      hospitalId: invitation.hospitalId,
      userId: user.id,
      role: invitation.role,
      department: invitation.department,
    });

    // Update invitation
    invitation.status = "accepted";
    await invitation.save();

    return res.status(200).json({
      message: "Invitation accepted successfully",
      member,
    });
  } catch (error) {
    console.error("Accept invitation error:", error);

    return res.status(500).json({
      message: "Server error while accepting invitation",
      error: error.message,
    });
  }
};