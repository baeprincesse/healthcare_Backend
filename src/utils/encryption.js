import crypto from "crypto";

export const MEDICAL_RECORD_ENCRYPTION_KEY = "MEDICAL_RECORD_ENCRYPTION_KEY";
export const MEDICAL_RECORD_ENCRYPTION_PREFIX = "enc:v1:";
export const SENSITIVE_MEDICAL_RECORD_FIELDS = [
  "diagnosis",
  "symptoms",
  "observations",
  "treatment",
  "prescription",
  "doctorNotes",
  "recommendations",
];

function getEncryptionKey() {
  const rawKey = process.env[MEDICAL_RECORD_ENCRYPTION_KEY];

  if (!rawKey || String(rawKey).trim() === "") {
    throw new Error(`Missing ${MEDICAL_RECORD_ENCRYPTION_KEY} environment variable.`);
  }

  return crypto.createHash("sha256").update(String(rawKey)).digest();
}

export function isEncryptedValue(value) {
  return typeof value === "string" && value.startsWith(MEDICAL_RECORD_ENCRYPTION_PREFIX);
}

export function encryptText(value) {
  if (value === null || value === undefined) {
    return value;
  }

  const text = String(value);
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${MEDICAL_RECORD_ENCRYPTION_PREFIX}${Buffer.concat([iv, tag, encrypted]).toString("base64")}`;
}

export function decryptText(value) {
  if (value === null || value === undefined) {
    return value;
  }

  const text = String(value);

  if (!isEncryptedValue(text)) {
    return text;
  }

  try {
    const key = getEncryptionKey();
    const payload = Buffer.from(text.slice(MEDICAL_RECORD_ENCRYPTION_PREFIX.length), "base64");
    const iv = payload.subarray(0, 12);
    const tag = payload.subarray(12, 28);
    const encrypted = payload.subarray(28);
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString("utf8");
  } catch (error) {
    throw new Error("Unable to decrypt medical record content.");
  }
}

export function decryptMedicalRecord(record) {
  if (!record) {
    return record;
  }

  const plainRecord = record.toJSON ? record.toJSON() : { ...record };

  for (const field of SENSITIVE_MEDICAL_RECORD_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(plainRecord, field)) {
      plainRecord[field] = decryptText(plainRecord[field]);
    }
  }

  return plainRecord;
}

export function decryptMedicalRecords(records) {
  if (!Array.isArray(records)) {
    return records;
  }

  return records.map((record) => decryptMedicalRecord(record));
}

export function encryptMedicalRecord(record) {
  if (!record) {
    return record;
  }

  const shallowRecord = { ...record };

  for (const field of SENSITIVE_MEDICAL_RECORD_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(shallowRecord, field) && shallowRecord[field] !== null && shallowRecord[field] !== undefined) {
      if (typeof shallowRecord[field] !== "string") {
        shallowRecord[field] = String(shallowRecord[field]);
      }

      if (!isEncryptedValue(shallowRecord[field])) {
        shallowRecord[field] = encryptText(shallowRecord[field]);
      }
    }
  }

  return shallowRecord;
}
