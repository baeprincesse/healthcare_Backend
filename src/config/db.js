import { QueryTypes, Sequelize } from "sequelize";

export const sequelize = new Sequelize("healthcare", "root", "", {
  host: "localhost",
  dialect: "mysql",
});
 export const connectDB = async () => {
  try {
    await sequelize.authenticate();
    await ensureHospitalNameColumn();
    await ensureRoleEnumMigration();
    await ensureHospitalMemberRoleMigration();
    await ensureInvitationRoleMigration();
    await ensureNotificationTypeMigration();
    await ensureMedicalRecordAccessAppointmentId();
    await ensureMedicalRecordAccessStatusColumns();
    await ensureMedicalRecordAppointmentIdNullable();
    const { default: PatientProfile } = await import("../user/PatientProfileModel.js");
    await PatientProfile.sync();
    const { default: IaAnalysis } = await import("../user/IaAnalysisModel.js");
    await IaAnalysis.sync();
    await ensureDoctorPatientProfiles();
    await ensurePasswordResetColumns();
    await ensureAppointmentPaymentEnums();
    console.log("Database connection has been established successfully.");
  } catch (error) {
    console.error("Unable to connect to the database:", error);
  }
};

async function ensurePasswordResetColumns() {
  const columns = [
    ["resetPasswordToken", "VARCHAR(64) NULL"],
    ["resetPasswordExpires", "DATETIME NULL"],
  ];

  for (const [name, definition] of columns) {
    const rows = await sequelize.query(
      `SELECT COUNT(*) AS count FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = :name`,
      { replacements: { name }, type: QueryTypes.SELECT }
    );

    if (Number(rows[0].count) === 0) {
      await sequelize.query(`ALTER TABLE users ADD COLUMN ${name} ${definition}`);
      console.log(`Added missing users.${name} column.`);
    }
  }
}

async function ensureAppointmentStatusEnum() {
  // First widen ENUM to include both old and new values for migration
  try {
    await sequelize.query("ALTER TABLE appointments MODIFY COLUMN status ENUM('DRAFT','PENDING','DISAPPROVED','CONFIRMED','RESCHEDULED','REASSIGN','IN_PROCESS','TERMINATED','NO_SHOW','PENDING','CONFIRMED','IN_PROCESS','TERMINATED') NOT NULL DEFAULT 'DRAFT'");
  } catch (e) { /* ignore */ }

  // Migrate old status values to new state machine values
  const updates = [
    "UPDATE appointments SET status = 'PENDING' WHERE status = 'PENDING'",
    "UPDATE appointments SET status = 'CONFIRMED' WHERE status = 'CONFIRMED'",
    "UPDATE appointments SET status = 'IN_PROCESS' WHERE status = 'IN_PROCESS'",
    "UPDATE appointments SET status = 'TERMINATED' WHERE status = 'TERMINATED'",
  ];
  for (const sql of updates) {
    try { await sequelize.query(sql); } catch (e) { /* ignore */ }
  }

  // Finally set ENUM to only new values
  try {
    await sequelize.query("ALTER TABLE appointments MODIFY COLUMN status ENUM('DRAFT','PENDING','DISAPPROVED','CONFIRMED','RESCHEDULED','REASSIGN','IN_PROCESS','TERMINATED','NO_SHOW') NOT NULL DEFAULT 'DRAFT'");
  } catch (e) { /* ignore */ }
}

async function ensureAppointmentPaymentEnums() {
  await sequelize.query("ALTER TABLE payments MODIFY COLUMN status ENUM('PENDING','PROCESSING','SUCCESS','COMPLETED','FAILED','EXPIRED') NOT NULL DEFAULT 'PENDING'");
}

async function ensureDoctorPatientProfiles() {
  await sequelize.query(`
    INSERT INTO patient_profiles (userId, createdAt, updatedAt)
    SELECT users.id, NOW(), NOW()
    FROM users
    LEFT JOIN patient_profiles ON patient_profiles.userId = users.id
    WHERE users.role = 'DOCTOR' AND patient_profiles.id IS NULL
  `);
}

async function ensureHospitalNameColumn() {
  const rows = await sequelize.query(
    `SELECT COUNT(*) AS count FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'hospitalName'`,
    { replacements: {}, type: QueryTypes.SELECT }
  );
  if (Number(rows[0].count) === 0) {
    await sequelize.query("ALTER TABLE users ADD COLUMN hospitalName VARCHAR(255) NULL");
    console.log("Added missing users.hospitalName column.");
  }
}

async function ensureRoleEnumMigration() {
  // First, ensure the ENUM includes both old and new values
  try {
    await sequelize.query("ALTER TABLE users MODIFY COLUMN role ENUM('PATIENT','DOCTOR','HEAD_ADMINISTRATOR','SUPER_ADMINISTRATOR','patient','doctor','hospital_admin','system_admin') NOT NULL DEFAULT 'PATIENT'");
  } catch (e) { /* ignore if already correct */ }

  // Migrate old role values to new uppercase names - run each separately
  const updates = [
    "UPDATE users SET role = 'PATIENT' WHERE role = 'patient'",
    "UPDATE users SET role = 'DOCTOR' WHERE role = 'doctor'",
    "UPDATE users SET role = 'HEAD_ADMINISTRATOR' WHERE role = 'hospital_admin'",
    "UPDATE users SET role = 'SUPER_ADMINISTRATOR' WHERE role = 'system_admin'",
  ];
  for (const sql of updates) {
    try {
      await sequelize.query(sql);
    } catch (e) { /* ignore */ }
  }

  // Finally, set the ENUM to only new values
  try {
    await sequelize.query("ALTER TABLE users MODIFY COLUMN role ENUM('PATIENT','DOCTOR','HEAD_ADMINISTRATOR','SUPER_ADMINISTRATOR') NOT NULL DEFAULT 'PATIENT'");
  } catch (e) { /* ignore */ }
}

async function ensureHospitalMemberRoleMigration() {
  // First widen ENUM to include secretary for migration
  try {
    await sequelize.query("ALTER TABLE hospital_members MODIFY COLUMN role ENUM('admin','doctor','secretary') NOT NULL");
  } catch (e) { /* ignore */ }

  // Delete any secretary members
  try {
    await sequelize.query("DELETE FROM hospital_members WHERE role = 'secretary'");
  } catch (e) { /* ignore */ }

  // Now set ENUM to only admin, doctor
  try {
    await sequelize.query("ALTER TABLE hospital_members MODIFY COLUMN role ENUM('admin','doctor') NOT NULL");
  } catch (e) { /* ignore */ }
}

async function ensureInvitationRoleMigration() {
  try {
    await sequelize.query("ALTER TABLE invitations MODIFY COLUMN role ENUM('doctor','secretary','admin') NOT NULL");
  } catch (e) { /* ignore */ }
  try {
    await sequelize.query("DELETE FROM invitations WHERE role = 'secretary'");
  } catch (e) { /* ignore */ }
  try {
    await sequelize.query("ALTER TABLE invitations MODIFY COLUMN role ENUM('doctor','admin') NOT NULL");
  } catch (e) { /* ignore */ }
}

async function ensureNotificationTypeMigration() {
  try {
    await sequelize.query("ALTER TABLE notifications MODIFY COLUMN type ENUM('consultation_started','appointment_confirmed','appointment_reminder','prescription','payment','record','affiliation_request','invitation','other') NOT NULL DEFAULT 'other'");
  } catch (e) { /* ignore */ }
}

async function ensureMedicalRecordAccessAppointmentId() {
  const rows = await sequelize.query(
    `SELECT COUNT(*) AS count FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'medical_record_access' AND COLUMN_NAME = 'appointmentId'`,
    { replacements: {}, type: QueryTypes.SELECT }
  );
  if (Number(rows[0].count) === 0) {
    await sequelize.query("ALTER TABLE medical_record_access ADD COLUMN appointmentId INTEGER NULL");
    console.log("Added missing medical_record_access.appointmentId column.");
  }
}

async function ensureMedicalRecordAppointmentIdNullable() {
  try {
    await sequelize.query("ALTER TABLE medical_records MODIFY COLUMN appointmentId INTEGER NULL");
  } catch (e) { /* ignore */ }
}

async function columnExists(tableName, columnName) {
  const rows = await sequelize.query(
    `SELECT COUNT(*) AS count FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :tableName AND COLUMN_NAME = :columnName`,
    { replacements: { tableName, columnName }, type: QueryTypes.SELECT }
  );
  return Number(rows[0].count) > 0;
}

async function ensureMedicalRecordAccessStatusColumns() {
  try {
    if (!(await columnExists("medical_record_access", "status"))) {
      await sequelize.query(
        "ALTER TABLE medical_record_access ADD COLUMN status ENUM('PENDING','ACCEPTED','REJECTED') NOT NULL DEFAULT 'PENDING'"
      );
      console.log("Added missing medical_record_access.status column.");
    }

    if (!(await columnExists("medical_record_access", "respondedAt"))) {
      await sequelize.query("ALTER TABLE medical_record_access ADD COLUMN respondedAt DATETIME NULL");
      console.log("Added missing medical_record_access.respondedAt column.");
    }

    // Existing rows: an authorized grant is an accepted request, everything else is still pending.
    await sequelize.query(
      "UPDATE medical_record_access SET status = 'ACCEPTED', respondedAt = COALESCE(authorizedAt, updatedAt) WHERE authorized = 1 AND status = 'PENDING'"
    );
  } catch (e) {
    console.error("Medical record access status migration warning:", e.message);
  }
}

export default sequelize;
