import User from "../user/user.model.js";
import Hospital from "../user/HospitalModel.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import bcrypt from "bcrypt";
import { Op } from "sequelize";
import { sendAccountConfirmationEmail } from "../services/emailService.js";

const ALLOWED_ROLES = ["patient", "doctor", "hospital_admin"];

const registerUser = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      confirm,
      role,
      specialty,
      professionalRegistrationNumber,
      hospitalId,
      hospitalName,
      address,
      city,
      hospitalPhone,
      hospitalEmail,
      description,
      officialRegistrationNumber,
      consultationFee,
    } = req.body;

    if (!role || !ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role. Allowed roles: patient, doctor, hospital_admin.",
      });
    }

    if (!name || !email || !phone || !password || !confirm) {
      return res.status(400).json({
        success: false,
        message: "All fields are required.",
      });
    }

    if (email.length < 5 || !email.includes("@") || !email.includes(".")) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address.",
      });
    }

    if (phone.length < 9 || !phone.startsWith("+237")) {
      return res.status(400).json({
        success: false,
        message: "Invalid phone number.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long.",
      });
    }

    if (password !== confirm) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match.",
      });
    }

    const existingEmail = await User.findOne({ where: { email } });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    if (role === "patient") {
      const user = await User.create({
        name,
        email,
        phone,
        password: hashedPassword,
        role: "patient",
      });

      const emailResult = await sendAccountConfirmationEmail(user);

if (!emailResult.success) {
  console.error(
    "Patient account created, but confirmation email failed:",
    emailResult.error
  );
}

      return res.status(201).json({
        success: true,
        message: "Patient registered successfully.",
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
        },
      });
    }

    if (role === "doctor") {
      const regNumber = professionalRegistrationNumber
        ? String(professionalRegistrationNumber).trim()
        : "";

      if (!regNumber) {
        return res.status(400).json({
          success: false,
          message: "Professional registration number is required for doctors.",
        });
      }

      if (regNumber.length < 3 || regNumber.length > 50) {
        return res.status(400).json({
          success: false,
          message: "Professional registration number must be between 3 and 50 characters.",
        });
      }

      if (!hospitalId) {
        return res.status(400).json({
          success: false,
          message: "Please select your hospital.",
        });
      }

      const hospital = await Hospital.findByPk(hospitalId);
      if (!hospital) {
        return res.status(404).json({
          success: false,
          message: "Hospital not found.",
        });
      }

      const existingRegNumber = await User.findOne({
        where: { professionalRegistrationNumber: regNumber },
      });
      if (existingRegNumber) {
        return res.status(409).json({
          success: false,
          message: "This professional registration number is already registered.",
        });
      }

      const user = await User.create({
        name,
        email,
        phone,
        password: hashedPassword,
        role: "doctor",
        specialty: specialty ? String(specialty).trim() : null,
        professionalRegistrationNumber: regNumber,
        accountStatus: "PENDING_APPROVAL",
        consultationFee: consultationFee ? parseFloat(consultationFee) : 5000,
      });

      await HospitalMember.create({
        hospitalId: hospital.id,
        userId: user.id,
        role: "doctor",
        status: "active",
        joinedAt: new Date(),
      });

     const emailResult = await sendAccountConfirmationEmail(user, {
  specialty: user.specialty,
});

if (!emailResult.success) {
  console.error(
    "Doctor account created, but confirmation email failed:",
    emailResult.error
  );
}

      return res.status(201).json({
        success: true,
        message: "Doctor registered successfully.",
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          specialty: user.specialty,
        },
      });
    }

    if (role === "hospital_admin") {
      const officialRegNumber = officialRegistrationNumber
        ? String(officialRegistrationNumber).trim()
        : "";

      if (!officialRegNumber) {
        return res.status(400).json({
          success: false,
          message: "Official hospital registration number is required.",
        });
      }

      if (officialRegNumber.length < 3 || officialRegNumber.length > 50) {
        return res.status(400).json({
          success: false,
          message: "Official hospital registration number must be between 3 and 50 characters.",
        });
      }

      if (!hospitalName || !address) {
        return res.status(400).json({
          success: false,
          message: "Hospital name and address are required.",
        });
      }

      const existingHospitalNumber = await Hospital.findOne({
        where: { officialRegistrationNumber: officialRegNumber },
      });
      if (existingHospitalNumber) {
        return res.status(409).json({
          success: false,
          message: "A hospital with this registration number already exists.",
        });
      }

      const user = await User.create({
        name,
        email,
        phone,
        password: hashedPassword,
        role: "hospital_admin",
      });

      let hospital = await Hospital.findOne({
        where: { name: { [Op.like]: hospitalName.trim() } },
      });

      if (!hospital) {
        hospital = await Hospital.create({
          name: hospitalName.trim(),
          address,
          city: city || null,
          phone: hospitalPhone || null,
          email: hospitalEmail || null,
          description: description || null,
          officialRegistrationNumber: officialRegNumber,
          createdBy: user.id,
          status: "approved",
        });
      } else if (!hospital.officialRegistrationNumber) {
        hospital.officialRegistrationNumber = officialRegNumber;
        await hospital.save();
      }

      const existingMembership = await HospitalMember.findOne({
        where: { hospitalId: hospital.id, userId: user.id },
      });

      if (!existingMembership) {
        await HospitalMember.create({
          hospitalId: hospital.id,
          userId: user.id,
          role: "admin",
          status: "active",
          joinedAt: new Date(),
        });
      }

     const emailResult = await sendAccountConfirmationEmail(user, {
  hospitalName: hospital.name,
});

if (!emailResult.success) {
  console.error(
    "Hospital administrator account created, but confirmation email failed:",
    emailResult.error
  );
}

      return res.status(201).json({
        success: true,
        message: "Hospital administrator registered successfully.",
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
        },
      });
    }

    return res.status(400).json({
      success: false,
      message: "Invalid role.",
    });
  } catch (error) {
    console.error("Registration error:", error);

    if (error.name === "SequelizeUniqueConstraintError") {
      const field = error.errors && error.errors[0] && error.errors[0].path;
      if (field === "professionalRegistrationNumber") {
        return res.status(409).json({
          success: false,
          message: "This professional registration number is already registered.",
        });
      }
      if (field === "officialRegistrationNumber") {
        return res.status(409).json({
          success: false,
          message: "A hospital with this registration number already exists.",
        });
      }
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Error registering user.",
      error: error.message,
    });
  }
};

export default registerUser;

export const getAll = async (req, res) => {
  try {
    const users = await User.findAll();
    return res.status(200).json({
      message: "Request successful",
      users,
    });
  } catch (error) {
    console.error("Error getting users:", error);
    return res.status(500).json({
      message: "Request failed",
      error: error.message,
    });
  }
};

export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findByPk(id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json(user);
  } catch (error) {
    console.error("Error getting user:", error);

    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export const getDoctorProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const user = await User.findByPk(userId);

    if (!user || user.role !== "doctor") {
      return res.status(403).json({
        success: false,
        message: "Only doctors can access this resource.",
      });
    }

    const membership = await HospitalMember.findOne({
      where: { userId, role: "doctor" },
      include: [
        {
          model: Hospital,
          as: "hospital",
          attributes: ["id", "name", "city"],
        },
      ],
    });

    return res.status(200).json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        specialty: user.specialty,
        professionalRegistrationNumber: user.professionalRegistrationNumber,
        consultationFee: parseFloat(user.consultationFee) || 5000,
      },
      hospital: membership?.hospital
        ? { id: membership.hospital.id, name: membership.hospital.name, city: membership.hospital.city }
        : null,
    });
  } catch (error) {
    console.error("Get doctor profile error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};

export const updateDoctorProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const user = await User.findByPk(userId);

    if (!user || user.role !== "doctor") {
      return res.status(403).json({
        success: false,
        message: "Only doctors can update this profile.",
      });
    }

    const { specialty, professionalRegistrationNumber, consultationFee } = req.body;

    if (professionalRegistrationNumber !== undefined) {
      const regNumber = String(professionalRegistrationNumber).trim();

      if (!regNumber) {
        return res.status(400).json({
          success: false,
          message: "Professional registration number is required for doctors.",
        });
      }

      if (regNumber.length < 3 || regNumber.length > 50) {
        return res.status(400).json({
          success: false,
          message: "Professional registration number must be between 3 and 50 characters.",
        });
      }

      if (regNumber !== user.professionalRegistrationNumber) {
        const existing = await User.findOne({
          where: {
            professionalRegistrationNumber: regNumber,
            id: { [Op.ne]: user.id },
          },
        });
        if (existing) {
          return res.status(409).json({
            success: false,
            message: "This professional registration number is already registered.",
          });
        }
        user.professionalRegistrationNumber = regNumber;
      }
    }

    if (specialty !== undefined) {
      user.specialty = specialty ? String(specialty).trim() : null;
    }

    if (consultationFee !== undefined) {
      const fee = parseFloat(consultationFee);
      if (isNaN(fee) || fee < 0) {
        return res.status(400).json({
          success: false,
          message: "Consultation fee must be a valid positive number.",
        });
      }
      user.consultationFee = fee;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Doctor profile updated successfully.",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        specialty: user.specialty,
        professionalRegistrationNumber: user.professionalRegistrationNumber,
        consultationFee: parseFloat(user.consultationFee) || 5000,
      },
    });
  } catch (error) {
    console.error("Update doctor profile error:", error);

    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        success: false,
        message: "This professional registration number is already registered.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
};
