import User from "../user/user.model.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import Hospital from "../user/HospitalModel.js";

export const getPendingDoctors = async (req, res) => {
  try {
    const doctors = await User.findAll({
      where: {
        role: "doctor",
        accountStatus: "PENDING_APPROVAL",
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

    const doctor = await User.findByPk(id);

    if (!doctor) {
      return res.status(404).json({
        message: "Doctor not found",
      });
    }

    if (doctor.role !== "doctor") {
      return res.status(400).json({
        message: "User is not a doctor",
      });
    }

    if (doctor.accountStatus === "APPROVED") {
      return res.status(400).json({
        message: "Doctor is already approved",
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

    const doctor = await User.findByPk(id);

    if (!doctor) {
      return res.status(404).json({
        message: "Doctor not found",
      });
    }

    if (doctor.role !== "doctor") {
      return res.status(400).json({
        message: "User is not a doctor",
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
        role: "doctor",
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
