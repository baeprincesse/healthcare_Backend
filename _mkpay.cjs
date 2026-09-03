const mysql = require("mysql2/promise");
(async () => {
  const c = await mysql.createConnection({ host: "localhost", user: "root", password: "", database: "healthcare" });
  await c.query(`
    CREATE TABLE IF NOT EXISTS payments (
      id INT NOT NULL AUTO_INCREMENT,
      patientId INT NOT NULL,
      appointmentId INT NULL,
      amount INT NOT NULL,
      currency VARCHAR(255) NOT NULL DEFAULT 'XAF',
      paymentMethod ENUM('MTN_MOMO', 'ORANGE_MONEY') NOT NULL,
      transactionReference VARCHAR(255) NULL,
      providerReference VARCHAR(255) NULL,
      status ENUM('PENDING', 'SUCCESS', 'FAILED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
      paidAt DATETIME NULL,
      failureReason VARCHAR(255) NULL,
      createdAt DATETIME NOT NULL,
      updatedAt DATETIME NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY payments_transactionReference_unique (transactionReference),
      KEY payments_appointmentId_fk (appointmentId),
      KEY payments_patientId_fk (patientId),
      CONSTRAINT payments_appointmentId_fk FOREIGN KEY (appointmentId) REFERENCES appointments (id) ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT payments_patientId_fk FOREIGN KEY (patientId) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB
  `);
  console.log("payments table created");
  const [rows] = await c.query("SHOW COLUMNS FROM payments");
  console.log("Columns:", rows.map(r => r.Field).join(", "));
  await c.end();
})();
