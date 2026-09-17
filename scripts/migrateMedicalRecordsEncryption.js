import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { sequelize } from "../src/config/db.js";
import MedicalRecord from "../src/user/MedicalRecordModel.js";
import { encryptText, isEncryptedValue, SENSITIVE_MEDICAL_RECORD_FIELDS } from "../src/utils/encryption.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

async function migrateMedicalRecords() {
  const recordCount = await MedicalRecord.count();
  const limit = 100;
  let offset = 0;
  let updated = 0;

  while (offset < recordCount) {
    const records = await MedicalRecord.findAll({
      attributes: ["id", ...SENSITIVE_MEDICAL_RECORD_FIELDS],
      offset,
      limit,
    });

    if (!records.length) {
      break;
    }

    for (const record of records) {
      const updates = {};

      for (const field of SENSITIVE_MEDICAL_RECORD_FIELDS) {
        const value = record.get(field);

        if (value === null || value === undefined || value === "") {
          continue;
        }

        if (isEncryptedValue(value)) {
          continue;
        }

        updates[field] = encryptText(value);
      }

      if (Object.keys(updates).length > 0) {
        await MedicalRecord.update(updates, {
          where: { id: record.id },
        });
        updated += 1;
      }
    }

    offset += records.length;
  }

  console.log(`Medical record encryption migration complete. Updated ${updated} record(s).`);
}

try {
  await sequelize.authenticate();
  await migrateMedicalRecords();
} catch (error) {
  console.error("Medical record migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
