import PatientProfile from "../user/PatientProfileModel.js";

const SEX_VALUES = new Set(["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY"]);
const BLOOD_GROUP_VALUES = new Set(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "UNKNOWN"]);
const TEXT_FIELDS = ["familyMedicalHistory", "allergies", "existingConditions", "currentMedications", "otherHealthInformation"];

function emptyProfile(userId) {
  return {
    userId,
    dateOfBirth: null,
    sex: null,
    bloodGroup: null,
    familyMedicalHistory: null,
    allergies: null,
    existingConditions: null,
    currentMedications: null,
    otherHealthInformation: null,
  };
}

function validatePayload(body) {
  const payload = {};
  const dateOfBirth = body.dateOfBirth || null;

  if (dateOfBirth) {
    const date = new Date(`${dateOfBirth}T00:00:00Z`);
    const today = new Date();
    const oldest = new Date(today.getUTCFullYear() - 130, today.getUTCMonth(), today.getUTCDate());
    if (Number.isNaN(date.getTime()) || date > today || date < oldest) {
      return "Date of birth must be a valid date within the last 130 years and cannot be in the future.";
    }
    payload.dateOfBirth = dateOfBirth;
  } else {
    payload.dateOfBirth = null;
  }

  for (const [field, values] of [["sex", SEX_VALUES], ["bloodGroup", BLOOD_GROUP_VALUES]]) {
    const value = body[field] || null;
    if (value !== null && !values.has(value)) return `Invalid ${field}.`;
    payload[field] = value;
  }

  for (const field of TEXT_FIELDS) {
    const value = body[field] == null ? null : String(body[field]).trim();
    if (value && value.length > 5000) return `${field} must be 5,000 characters or fewer.`;
    payload[field] = value || null;
  }

  return payload;
}

export async function getPatientProfile(req, res) {
  try {
    const profile = await PatientProfile.findOne({ where: { userId: req.user.id } });
    return res.status(200).json({ profile: profile || emptyProfile(req.user.id) });
  } catch (error) {
    console.error("Get patient profile error:", error.message);
    return res.status(500).json({ message: "Unable to load your health profile." });
  }
}

export async function updatePatientProfile(req, res) {
  try {
    const payload = validatePayload(req.body || {});
    if (typeof payload === "string") return res.status(400).json({ message: payload });

    const [profile] = await PatientProfile.findOrCreate({
      where: { userId: req.user.id },
      defaults: { userId: req.user.id, ...payload },
    });
    if (profile.userId !== req.user.id) return res.status(403).json({ message: "You cannot update this profile." });
    await profile.update(payload);

    return res.status(200).json({ message: "Health information saved successfully.", profile });
  } catch (error) {
    console.error("Update patient profile error:", error.message);
    return res.status(500).json({ message: "Unable to save your health profile." });
  }
}