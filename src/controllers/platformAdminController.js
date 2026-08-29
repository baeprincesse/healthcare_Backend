import Hospital from "../user/HospitalModel.js";


// ==========================================
// GET PENDING HOSPITALS
// ==========================================

export const getPendingHospitals = async (
  req,
  res
) => {
  try {

    const hospitals = await Hospital.findAll({
      where: {
        status: "pending",
      },

      order: [
        ["createdAt", "DESC"],
      ],
    });

    return res.status(200).json({
      message:
        "Pending hospitals retrieved successfully",

      hospitals,
    });

  } catch (error) {

    console.error(
      "Get pending hospitals error:",
      error
    );

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};


// ==========================================
// APPROVE HOSPITAL
// ==========================================

export const approveHospital = async (
  req,
  res
) => {
  try {

    const { id } = req.params;

    const hospital =
      await Hospital.findByPk(id);

    if (!hospital) {
      return res.status(404).json({
        message: "Hospital not found",
      });
    }

    if (hospital.status === "approved") {
      return res.status(400).json({
        message:
          "Hospital is already approved",
      });
    }

    hospital.status = "approved";

    await hospital.save();

    return res.status(200).json({
      message:
        "Hospital approved successfully",

      hospital,
    });

  } catch (error) {

    console.error(
      "Approve hospital error:",
      error
    );

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};


// ==========================================
// REJECT HOSPITAL
// ==========================================

export const rejectHospital = async (
  req,
  res
) => {
  try {

    const { id } = req.params;

    const hospital =
      await Hospital.findByPk(id);

    if (!hospital) {
      return res.status(404).json({
        message: "Hospital not found",
      });
    }

    hospital.status = "rejected";

    await hospital.save();

    return res.status(200).json({
      message:
        "Hospital rejected successfully",

      hospital,
    });

  } catch (error) {

    console.error(
      "Reject hospital error:",
      error
    );

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};