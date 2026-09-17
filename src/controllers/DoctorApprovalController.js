import User from "../user/user.model.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import Hospital from "../user/HospitalModel.js";
import { Op } from "sequelize";

export const getPendingDoctors = async (req, res) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    let whereClause = {
      role: "DOCTOR",
      accountStatus: "PENDING_APPROVAL",
    };

    // HEAD_ADMINISTRATOR only sees doctors affiliated with their hospital
    if (userRole === "HEAD_ADMINISTRATOR") {
      const headHospital = await HospitalMember.findOne({
        where: { userId, role: "admin" },
      });
      if (!headHospital) {
        return res.status(403).json({
          message: "You are not associated with any hospital.",
        });
      }

      const doctorIds = await HospitalMember.findAll({
        where: { hospitalId: headHospital.hospitalId, role: "doctor" },
        attributes: ["userId"],
      });
      const ids = doctorIds.map((m) => m.userId);
      if (ids.length === 0) {
        return res.status(200).json({
          message: "Pending doctors retrieved successfully",
          doctors: [],
        });
      }
      whereClause = { ...whereClause, id: { [Op.in]: ids } };
    }

    const doctors = await User.findAll({
      where: whereClause,
      include: [
        {
          model: HospitalMember,
          as: "memberships",
          include: [
            {
              model: Hospital,
              as: "hospital",
              attributes: ["id", "name", "city"],
            },
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      message: "Pending doctors retrieved successfully",
      doctors,
    });
  } catch (error) {
    console.error("Get pending doctors error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const approveDoctor = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    const doctor = await User.findByPk(id);

    if (!doctor) {
      return res.status(404).json({
        message: "Doctor not found",
      });
    }

    if (doctor.role !== "DOCTOR") {
      return res.status(400).json({
        message: "User is not a doctor",
      });
    }

    if (doctor.accountStatus === "APPROVED") {
      return res.status(400).json({
        message: "Doctor is already approved",
      });
    }

    // Only SUPER_ADMINISTRATOR can approve any doctor.
    // HEAD_ADMINISTRATOR can only approve doctors affiliated with their own hospital.
    if (userRole === "HEAD_ADMINISTRATOR") {
      const headHospital = await HospitalMember.findOne({
        where: { userId, role: "admin" },
      });
      if (!headHospital) {
        return res.status(403).json({
          message: "You are not associated with any hospital.",
        });
      }

      const doctorMembership = await HospitalMember.findOne({
        where: { userId: doctor.id, hospitalId: headHospital.hospitalId },
      });
      if (!doctorMembership) {
        return res.status(403).json({
          message: "This doctor is not affiliated with your hospital.",
        });
      }
    } else if (userRole !== "SUPER_ADMINISTRATOR") {
      return res.status(403).json({
        message: "You do not have permission to approve doctors.",
      });
    }

    doctor.accountStatus = "APPROVED";
    await doctor.save();

    return res.status(200).json({
      message: "Doctor approved successfully",
      doctor: {
        id: doctor.id,
        name: doctor.name,
        email: doctor.email,
        specialty: doctor.specialty,
        accountStatus: doctor.accountStatus,
      },
    });
  } catch (error) {
    console.error("Approve doctor error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const rejectDoctor = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    const doctor = await User.findByPk(id);

    if (!doctor) {
      return res.status(404).json({
        message: "Doctor not found",
      });
    }

    if (doctor.role !== "DOCTOR") {
      return res.status(400).json({
        message: "User is not a doctor",
      });
    }

    if (userRole === "HEAD_ADMINISTRATOR") {
      const headHospital = await HospitalMember.findOne({
        where: { userId, role: "admin" },
      });
      if (!headHospital) {
        return res.status(403).json({
          message: "You are not associated with any hospital.",
        });
      }
      const doctorMembership = await HospitalMember.findOne({
        where: { userId: doctor.id, hospitalId: headHospital.hospitalId },
      });
      if (!doctorMembership) {
        return res.status(403).json({
          message: "This doctor is not affiliated with your hospital.",
        });
      }
    } else if (userRole !== "SUPER_ADMINISTRATOR") {
      return res.status(403).json({
        message: "You do not have permission to reject doctors.",
      });
    }

    doctor.accountStatus = "REJECTED";
    await doctor.save();

    return res.status(200).json({
      message: "Doctor rejected successfully",
      doctor: {
        id: doctor.id,
        name: doctor.name,
        email: doctor.email,
        specialty: doctor.specialty,
        accountStatus: doctor.accountStatus,
      },
    });
  } catch (error) {
    console.error("Reject doctor error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const getAllDoctorsWithStatus = async (req, res) => {
  try {
    const doctors = await User.findAll({
      where: {
        role: "DOCTOR",
      },
      include: [
        {
          model: HospitalMember,
          as: "memberships",
          include: [
            {
              model: Hospital,
              as: "hospital",
              attributes: ["id", "name", "city"],
            },
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      message: "Doctors retrieved successfully",
      doctors,
    });
  } catch (error) {
    console.error("Get doctors error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};
