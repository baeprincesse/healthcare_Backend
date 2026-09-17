const mysql = require("mysql2/promise");
const bcrypt = require("bcrypt");

(async () => {
  const c = await mysql.createConnection({ host: "localhost", user: "root", password: "", database: "healthcare" });

  const seed = async (name, email, phone, password, role, extra = {}) => {
    const existing = await c.query("SELECT id FROM users WHERE email = ?", [email]);
    const hash = await bcrypt.hash(password, 10);
    if (existing[0].length > 0) {
      // Update existing user with correct role
      await c.query(
        "UPDATE users SET name = ?, phone = ?, password = ?, role = ?, accountStatus = 'APPROVED', consultationFee = 5000 WHERE email = ?",
        [name, phone, hash, role, email]
      );
      if (extra.specialty) {
        await c.query("UPDATE users SET specialty = ?, professionalRegistrationNumber = ? WHERE email = ?", [extra.specialty, extra.professionalRegistrationNumber || null, email]);
      }
      console.log(`Updated: ${email} (${role})`);
      return;
    }
    await c.query(
      "INSERT INTO users (name, email, phone, password, role, accountStatus, consultationFee, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, 'APPROVED', 5000, NOW(), NOW())",
      [name, email, phone, hash, role]
    );
    console.log(`Seeded: ${email} (${role})`);
  };

await seed("System Admin", "admin@medicare.com", "+237600000001", "admin123", "SUPER_ADMINISTRATOR");
await seed("Test Patient", "test@gmail.com", "+237600000002", "password123", "PATIENT");
await seed("Hospital Admin", "hospital1@gmail.com", "+237600000003", "password123", "HEAD_ADMINISTRATOR");
await seed("Dr. John", "john@gmail.com", "+237600000004", "password123", "DOCTOR", { specialty: "Cardiology", professionalRegistrationNumber: "DOC-001" });

  // Ensure hospital exists for hospital admin
  const [hospitals] = await c.query("SELECT id FROM hospitals WHERE name = 'General Hospital'");
  let hospitalId;
  if (hospitals.length === 0) {
    const r = await c.query("INSERT INTO hospitals (name, address, city, status, createdAt, updatedAt) VALUES ('General Hospital', '123 Main St', 'Yaounde', 'approved', NOW(), NOW())");
    hospitalId = r[0].insertId;
  } else {
    hospitalId = hospitals[0].id;
  }
  console.log("Hospital ID:", hospitalId);

  // Link doctor to hospital
  const [docRows] = await c.query("SELECT id FROM users WHERE email = 'john@gmail.com'");
  const doctorId = docRows[0].id;
  const [memRows] = await c.query("SELECT id FROM hospital_members WHERE userId = ? AND hospitalId = ?", [doctorId, hospitalId]);
  if (memRows.length === 0) {
    await c.query("INSERT INTO hospital_members (hospitalId, userId, role, status, joinedAt, createdAt, updatedAt) VALUES (?, ?, 'doctor', 'active', NOW(), NOW(), NOW())", [hospitalId, doctorId]);
    console.log("Doctor linked to hospital");
  }

  // Link hospital admin to hospital
  const [adminRows] = await c.query("SELECT id FROM users WHERE email = 'hospital1@gmail.com'");
  const adminId = adminRows[0].id;
  const [admMemRows] = await c.query("SELECT id FROM hospital_members WHERE userId = ? AND hospitalId = ?", [adminId, hospitalId]);
  if (admMemRows.length === 0) {
    await c.query("INSERT INTO hospital_members (hospitalId, userId, role, status, joinedAt, createdAt, updatedAt) VALUES (?, ?, 'admin', 'active', NOW(), NOW(), NOW())", [hospitalId, adminId]);
    console.log("Hospital admin linked to hospital");
  }

  await c.end();
  console.log("Seeding complete.");
})();