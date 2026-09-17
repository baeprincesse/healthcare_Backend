import { Op } from "sequelize";
import MedicalRecord from "../user/MedicalRecordModel.js";
import MedicalRecordAccess from "../user/MedicalRecordAccessModel.js";
import Appointment from "../user/AppointmentModel.js";
import User from "../user/user.model.js";
import HospitalMember from "../user/HospitalMemberModel.js";
import Hospital from "../user/HospitalModel.js";
import Availability from "../user/AvailabilityModel.js";
import PatientProfile from "../user/PatientProfileModel.js";
import IaAnalysis from "../user/IaAnalysisModel.js";
import { generateMedicalAnalysis } from "../ai/geminiService.js";
import { MODELS } from "../ai/geminiService.js";
import { decryptMedicalRecords } from "../utils/encryption.js";

const DISCLAIMER =
  "AI-assisted clinical decision support. This information does not constitute a definitive diagnosis or treatment plan. Final clinical decisions must be made by a qualified healthcare professional.";
const REQUEST_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 5;
const requestLog = new Map();
const CHAT_MAX_MESSAGE_LENGTH = 2000;
const CHAT_MAX_HISTORY = 20;
const CHAT_URGENCY_VALUES = new Set(["routine", "soon", "urgent", "emergency"]);
const CHAT_MAX_REQUESTS_PER_WINDOW = 10;
const CHAT_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const CHAT_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const SYSTEM_INSTRUCTION = `You are an AI clinical decision-support assistant integrated into a healthcare platform.
You assist qualified healthcare professionals by organizing and analyzing patient information.
You are not a doctor and must not provide a definitive diagnosis or prescribe treatment.
Analyze only the supplied information. Do not invent patient information. If information is missing, say "Insufficient information".
Distinguish confirmed diagnoses already entered by a clinician from possible conditions to consider.
Return only valid JSON with this exact shape:
{
  "patientSummary": "string",
  "keyFindings": ["string"],
  "possibleConditions": ["string"],
  "riskFactors": ["string"],
  "recommendedQuestions": ["string"],
  "warningSigns": ["string"],
  "clinicalConsiderations": ["string"]
}
The healthcare professional makes all final clinical decisions.`;

function parseAnalysis(rawAnalysis) {
  const withoutFence = rawAnalysis
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");

  let parsed;
  try {
    parsed = JSON.parse(withoutFence);
  } catch {
    const error = new Error("Gemini returned malformed JSON.");
    error.code = "GEMINI_INVALID_RESPONSE";
    throw error;
  }

  const arrayFields = [
    "keyFindings",
    "possibleConditions",
    "riskFactors",
    "recommendedQuestions",
    "warningSigns",
    "clinicalConsiderations",
  ];

  if (!parsed || typeof parsed !== "object" || typeof parsed.patientSummary !== "string") {
    const error = new Error("Gemini returned an invalid analysis structure.");
    error.code = "GEMINI_INVALID_RESPONSE";
    throw error;
  }

  for (const field of arrayFields) {
    if (!Array.isArray(parsed[field]) || !parsed[field].every((item) => typeof item === "string")) {
      const error = new Error("Gemini returned an invalid analysis structure.");
      error.code = "GEMINI_INVALID_RESPONSE";
      throw error;
    }
  }

  return { ...parsed, disclaimer: DISCLAIMER };
}

function toPromptData(records, appointments) {
  return {
    medicalRecords: records.map((record) => ({
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      diagnosis: record.diagnosis,
      symptoms: record.symptoms,
      observations: record.observations,
      treatment: record.treatment,
      prescription: record.prescription,
      doctorNotes: record.doctorNotes,
      recommendations: record.recommendations,
    })),
    appointments: appointments.map((appointment) => ({
      appointmentDate: appointment.appointmentDate,
      appointmentTime: appointment.appointmentTime,
      consultationType: appointment.consultationType,
      reason: appointment.reason,
      status: appointment.status,
    })),
  };
}

  function getAge(dateOfBirth) {
    if (!dateOfBirth) return null;
    const birth = new Date(`${dateOfBirth}T00:00:00Z`);
    if (Number.isNaN(birth.getTime())) return null;
    const today = new Date();
    let age = today.getUTCFullYear() - birth.getUTCFullYear();
    if (today.getUTCMonth() < birth.getUTCMonth() || (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() < birth.getUTCDate())) age -= 1;
    return age >= 0 ? age : null;
  }

export async function analyzePatient(req, res) {
  try {
    const doctorId = req.user.id;
    const patientId = Number(req.params.patientId);

    const now = Date.now();
    const recentRequests = (requestLog.get(doctorId) || []).filter(
      (timestamp) => now - timestamp < REQUEST_WINDOW_MS
    );
    if (recentRequests.length >= MAX_REQUESTS_PER_WINDOW) {
      return res.status(429).json({
        message: "Too many AI analyses requested. Please retry later.",
      });
    }
    recentRequests.push(now);
    requestLog.set(doctorId, recentRequests);

    if (!Number.isInteger(patientId) || patientId <= 0) {
      return res.status(400).json({ message: "Invalid patient ID." });
    }

    const patient = await User.findOne({
      where: { id: patientId, role: "PATIENT" },
      attributes: ["id"],
    });

    if (!patient) {
      return res.status(404).json({ message: "Patient not found." });
    }

    const access = await MedicalRecordAccess.findOne({
      where: { patientId, doctorId, authorized: true },
    });

    if (!access) {
      return res.status(403).json({
        message: "Patient has not authorized you to access their medical records.",
      });
    }

    const records = await MedicalRecord.findAll({
      where: { patientId },
      attributes: [
        "createdAt",
        "updatedAt",
        "diagnosis",
        "symptoms",
        "observations",
        "treatment",
        "prescription",
        "doctorNotes",
        "recommendations",
      ],
      order: [["createdAt", "DESC"]],
    });

    const decryptedRecords = decryptMedicalRecords(records);

    if (decryptedRecords.length === 0) {
      return res.status(404).json({ message: "No medical records available for this patient." });
    }

    const appointments = await Appointment.findAll({
      where: {
        patientId,
        doctorId,
        [Op.or]: [
          { status: "IN_PROCESS" },
          { status: "TERMINATED" },
        ],
      },
      attributes: ["appointmentDate", "appointmentTime", "consultationType", "reason", "status"],
      order: [["appointmentDate", "DESC"], ["appointmentTime", "DESC"]],
      limit: 10,
    });

    const prompt = `${SYSTEM_INSTRUCTION}\n\nAuthorized patient clinical data:\n${JSON.stringify(
      toPromptData(decryptedRecords, appointments),
      null,
      2
    )}`;

    const rawAnalysis = await generateMedicalAnalysis(prompt);
    return res.status(200).json({ analysis: parseAnalysis(rawAnalysis) });
  } catch (error) {
    if (error.code === "GEMINI_NOT_CONFIGURED") {
      return res.status(503).json({ message: "AI medical analysis is not configured." });
    }

    if (error.code === "GEMINI_INVALID_RESPONSE" || error.code === "GEMINI_EMPTY_RESPONSE") {
      return res.status(502).json({ message: "The AI returned an invalid analysis. Please retry." });
    }

    if (error.status === 429 || error.code === 429) {
      return res.status(429).json({ message: "AI analysis is temporarily rate-limited. Please retry later." });
    }

    console.error("Analyze patient with AI error:", error.message);
    return res.status(503).json({ message: "AI analysis is temporarily unavailable. Please retry later." });
  }
}

const PATIENT_CHAT_INSTRUCTION = `You are a patient-facing AI health information assistant.
You are not a doctor and must not provide a definitive diagnosis or prescribe medication.
Use only the symptoms and conversation supplied by the patient. Do not invent facts, doctors, prices, appointments, or availability.
Ask only one or a few relevant follow-up questions at a time. When enough information is available, provide a cautious assessment using "possible conditions to consider" language.
Identify the most appropriate specialty using the available doctor specialties listed below. If the symptoms may be an emergency, prioritize immediate emergency care and do not reassure the patient or suggest waiting for a routine appointment.
Return only valid JSON with this shape:
{
  "type": "follow_up_question" or "assessment",
  "message": "clear response to the patient",
  "summary": "string",
  "symptoms": ["string"],
  "possibleConditions": ["string"],
  "specialty": "string or null",
  "urgency": "routine, soon, urgent, or emergency",
  "warningSigns": ["string"],
  "recommendation": "string",
  "assessmentComplete": true or false
}
For follow-up questions, assessmentComplete must be false and specialty may be null. For an assessment, assessmentComplete must be true.
Always include this safety disclaimer in the message or recommendation: AI-assisted health information is not a definitive diagnosis or treatment plan. A qualified healthcare professional must make final decisions.`;

function parsePatientChatResponse(rawResponse) {
  const withoutFence = rawResponse
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");

  let parsed;
  try {
    parsed = JSON.parse(withoutFence);
  } catch {
    const error = new Error("Gemini returned malformed chat JSON.");
    error.code = "GEMINI_INVALID_RESPONSE";
    throw error;
  }

  const requiredArrays = ["symptoms", "possibleConditions", "warningSigns"];
  const valid = parsed && typeof parsed === "object" &&
    ["follow_up_question", "assessment"].includes(parsed.type) &&
    typeof parsed.message === "string" &&
    typeof parsed.summary === "string" &&
    typeof parsed.recommendation === "string" &&
    (parsed.specialty === null || typeof parsed.specialty === "string") &&
    CHAT_URGENCY_VALUES.has(parsed.urgency) &&
    typeof parsed.assessmentComplete === "boolean" &&
    requiredArrays.every((field) => Array.isArray(parsed[field]) && parsed[field].every((item) => typeof item === "string"));

  if (!valid || (parsed.type === "assessment" && !parsed.assessmentComplete) ||
      (parsed.type === "follow_up_question" && parsed.assessmentComplete)) {
    const error = new Error("Gemini returned an invalid chat structure.");
    error.code = "GEMINI_INVALID_RESPONSE";
    throw error;
  }

  return parsed;
}

async function findRecommendedDoctors(specialty) {
  if (!specialty) return [];

  const members = await HospitalMember.findAll({
    where: { role: "doctor", status: "active" },
    include: [
      {
        model: User,
        as: "user",
        required: true,
        where: { role: "DOCTOR", accountStatus: "APPROVED" },
        attributes: ["id", "name", "specialty", "consultationFee"],
      },
      {
        model: Hospital,
        as: "hospital",
        required: true,
        where: { status: "approved" },
        attributes: ["id", "name", "city"],
      },
    ],
  });

  const normalizedSpecialty = specialty.trim().toLowerCase();
  const matching = members.filter((member) =>
    member.user?.specialty?.trim().toLowerCase() === normalizedSpecialty
  );

  const doctorIds = matching.map((member) => member.user.id);
  const availableDoctors = doctorIds.length === 0 ? [] : await Availability.findAll({
    where: { doctorId: doctorIds, isAvailable: true },
    attributes: ["doctorId"],
    group: ["doctorId"],
  });
  const availableIds = new Set(availableDoctors.map((availability) => availability.doctorId));

  return matching
    .map((member) => ({
      id: member.user.id,
      name: member.user.name,
      specialty: member.user.specialty,
      consultationFee: member.user.consultationFee,
      hospital: member.hospital
        ? { id: member.hospital.id, name: member.hospital.name, city: member.hospital.city }
        : null,
      available: availableIds.has(member.user.id),
    }))
    .sort((left, right) => Number(right.available) - Number(left.available));
}

export async function chatWithPatient(req, res) {
  try {
    const now = Date.now();
    const requestKey = `patient:${req.user.id}`;
    const recentRequests = (requestLog.get(requestKey) || []).filter(
      (timestamp) => now - timestamp < REQUEST_WINDOW_MS
    );
    if (recentRequests.length >= CHAT_MAX_REQUESTS_PER_WINDOW) {
      return res.status(429).json({
        message: "Too many AI messages requested. Please retry later.",
      });
    }
    recentRequests.push(now);
    requestLog.set(requestKey, recentRequests);

    const { message, history = [], image } = req.body || {};
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ message: "A symptom message is required." });
    }
    if (message.length > CHAT_MAX_MESSAGE_LENGTH) {
      return res.status(400).json({ message: "Please keep your message under 2,000 characters." });
    }
    if (image !== undefined) {
      if (!image || !CHAT_IMAGE_TYPES.has(image.mimeType) || typeof image.data !== "string") {
        return res.status(400).json({ message: "Only JPEG, PNG, and WebP images are supported." });
      }
      const imageBytes = Buffer.byteLength(image.data, "base64");
      if (!imageBytes || imageBytes > CHAT_MAX_IMAGE_BYTES) {
        return res.status(400).json({ message: "Images must be smaller than 5 MB." });
      }
    }
    if (!Array.isArray(history) || history.length > CHAT_MAX_HISTORY || history.some(
      (item) => !item || !["user", "assistant"].includes(item.role) ||
        typeof item.content !== "string" || item.content.length > CHAT_MAX_MESSAGE_LENGTH
    )) {
      return res.status(400).json({ message: "Conversation history is invalid or too large." });
    }

    const doctors = await HospitalMember.findAll({
      where: { role: "doctor", status: "active" },
      include: [{
        model: User,
        as: "user",
        required: true,
        where: { role: "DOCTOR", accountStatus: "APPROVED" },
        attributes: ["specialty"],
      }],
    });
    const healthProfile = await PatientProfile.findOne({
      where: { userId: req.user.id },
      attributes: ["dateOfBirth", "sex", "bloodGroup", "familyMedicalHistory", "allergies", "existingConditions", "currentMedications", "otherHealthInformation"],
    });
    const profileContext = healthProfile ? {
      age: getAge(healthProfile.dateOfBirth),
      sex: healthProfile.sex,
      bloodGroup: healthProfile.bloodGroup,
      familyMedicalHistory: healthProfile.familyMedicalHistory,
      allergies: healthProfile.allergies,
      existingConditions: healthProfile.existingConditions,
      currentMedications: healthProfile.currentMedications,
      otherHealthInformation: healthProfile.otherHealthInformation,
    } : {};
    const availableSpecialties = [...new Set(doctors.map((member) => member.user?.specialty).filter(Boolean))];
    const prompt = `${PATIENT_CHAT_INSTRUCTION}\n\nRelevant patient-reported health profile (use only when relevant; it is not a diagnosis): ${JSON.stringify(profileContext)}\n\nAvailable specialties on this platform (choose only one of these when appropriate): ${JSON.stringify(availableSpecialties)}\n\nConversation:\n${JSON.stringify([
      ...history.slice(-CHAT_MAX_HISTORY),
      { role: "user", content: message.trim() },
    ])}${image ? "\n\nThe patient attached an image. Consider only visible, clinically relevant details and state clearly when the image is unclear or insufficient." : ""}`;

    const response = parsePatientChatResponse(await generateMedicalAnalysis(prompt, image));
    let recommendedDoctors = [];
    let recommendationMessage = null;

    if (response.assessmentComplete && response.urgency !== "emergency" && response.specialty) {
      recommendedDoctors = await findRecommendedDoctors(response.specialty);
      if (recommendedDoctors.length === 0) {
        recommendationMessage = `No approved doctor matching ${response.specialty} is currently available on the platform.`;
      }
    }

    await IaAnalysis.create({
      patientId: req.user.id,
      conversationId: typeof req.body?.conversationId === "string" ? req.body.conversationId.slice(0, 100) : null,
      symptoms: message.trim(),
      aiAnalysis: JSON.stringify(response),
      recommendations: response.recommendation,
      suggestedDoctors: recommendedDoctors,
      modelUsed: MODELS[0],
      status: "COMPLETED",
    });

    return res.status(200).json({
      response,
      recommendedDoctors,
      recommendationMessage,
    });
  } catch (error) {
    console.error("Patient AI chat error:", error.message);
    if (error.code === "GEMINI_NOT_CONFIGURED" || error.code === "GEMINI_EMPTY_RESPONSE") {
      return res.status(503).json({ message: "Sorry, the AI assistant is temporarily unavailable. Please try again later." });
    }
    if (error.code === "GEMINI_INVALID_RESPONSE") {
      return res.status(502).json({ message: "The AI assistant returned an invalid response. Please try again." });
    }
    if (error.status === 429 || error.code === 429) {
      return res.status(429).json({ message: "The AI assistant is temporarily rate-limited. Please try again later." });
    }
    console.error("Patient AI chat error:", error.message);
    return res.status(503).json({ message: "Sorry, the AI assistant is temporarily unavailable. Please try again later." });
  }
}

export async function getPatientIaAnalyses(req, res) {
  try {
    const analyses = await IaAnalysis.findAll({
      where: { patientId: req.user.id },
      order: [["createdAt", "DESC"]],
      limit: 50,
    });
    return res.status(200).json({ success: true, analyses });
  } catch (error) {
    console.error("Get AI analysis history error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to load AI analysis history." });
  }
}