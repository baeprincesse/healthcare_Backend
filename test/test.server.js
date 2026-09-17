import supertest from "supertest";
import { app } from "../server.js";
import { expect } from "chai";
import Appointment from "../src/user/AppointmentModel.js";
import Availability from "../src/user/AvailabilityModel.js";
import bcrypt from "bcrypt";
import { connectDB, sequelize } from "../src/config/db.js";
import { initAssociations } from "../src/config/associations.js";
import User from "../src/user/user.model.js";
import Hospital from "../src/user/HospitalModel.js";
import HospitalMember from "../src/user/HospitalMemberModel.js";
import MedicalRecordAccess from "../src/user/MedicalRecordAccessModel.js";
import Notification from "../src/user/NotificationModel.js";

describe("Legacy seeded Authentication, Hospital and Appointment tests", function () {
  this.timeout(15000);

  before(async () => {
    await connectDB();
    initAssociations();
  });

  let systemAdminToken;
  let hospitalAdminToken;
  let patientToken;
  let doctorToken;

  let hospitalId;
  let doctorId;
  let appointmentId;
  let availabilityId;

  let appointmentDate;
  let appointmentTime;


  // 1. SYSTEM ADMIN LOGIN
 
  it("should log in the System Administrator", async () => {

    const response = await supertest(app)
      .post("/api/users/login")
      .send({
        email: "admin@medicare.com",
        password: "admin123",
      });

    console.log("SYSTEM ADMIN LOGIN RESPONSE:", response.body);

    expect(response.status).to.equal(200);
    expect(response.body.token).to.exist;

    systemAdminToken = response.body.token;
  });



  // 2. PATIENT LOGIN
  it("should log in the existing patient", async () => {

    const response = await supertest(app)
      .post("/api/users/login")
      .send({
        email: "test@gmail.com",
        password: "password123",
      });

    console.log("PATIENT LOGIN RESPONSE:", response.body);

    expect(response.status).to.equal(200);
    expect(response.body.token).to.exist;

    patientToken = response.body.token;
  });


 
  // 3. HOSPITAL ADMIN LOGIN

  it("should log in the existing hospital administrator", async () => {

    const response = await supertest(app)
      .post("/api/users/login")
      .send({
        email: "hospital1@gmail.com",
        password: "password123",
      });

    console.log("HOSPITAL ADMIN LOGIN RESPONSE:", response.body);

    expect(response.status).to.equal(200);
    expect(response.body.token).to.exist;

    hospitalAdminToken = response.body.token;
  });


 
  // 4. GET MY HOSPITAL
  it("should retrieve the hospital of the hospital administrator", async () => {

    const response = await supertest(app)
      .get("/api/hospitals/my-hospital")
      .set("Authorization", `Bearer ${hospitalAdminToken}`);

    console.log("MY HOSPITAL RESPONSE:", response.body);

    expect(response.status).to.equal(200);
    expect(response.body.exists).to.equal(true);
    expect(response.body.hospital).to.exist;

    hospitalId = response.body.hospital.id;

    expect(hospitalId).to.exist;

    console.log("HOSPITAL ID:", hospitalId);
  });


 
  // 5. DOCTOR LOGIN
  it("should log in the existing doctor", async () => {

    const response = await supertest(app)
      .post("/api/users/login")
      .send({
        email: "john@gmail.com",
        password: "password123",
      });

    console.log("DOCTOR LOGIN RESPONSE:", response.body);

    expect(response.status).to.equal(200);
    expect(response.body.token).to.exist;

    doctorToken = response.body.token;

    /*
     * Depending on your login response structure,
     * the user can be inside response.body.user.
     */
    expect(response.body.user).to.exist;

    doctorId = response.body.user.id;

    expect(doctorId).to.exist;

    console.log("DOCTOR ID:", doctorId);
  });


  // 6. CREATE DOCTOR AVAILABILITY
  it("should create a doctor availability slot", async () => {

    /*
     * Create availability for tomorrow.
     */
    const tomorrow = new Date();

    tomorrow.setDate(tomorrow.getDate() + 1);

    appointmentDate = tomorrow.toISOString().split("T")[0];
    appointmentTime = "10:00";

    const response = await supertest(app)
      .post("/api/availability/create")
      .set("Authorization", `Bearer ${doctorToken}`)
      .send({
        hospitalId: hospitalId,
        date: appointmentDate,
        startTime: "10:00",
        endTime: "12:00",
      });

    console.log("CREATE AVAILABILITY RESPONSE:", response.body);

    expect(response.status).to.equal(201);
    expect(response.body.success).to.equal(true);
    expect(response.body.data).to.exist;

    availabilityId = response.body.data.id;

    expect(availabilityId).to.exist;

    console.log("AVAILABILITY ID:", availabilityId);
    console.log("APPOINTMENT DATE:", appointmentDate);
  });


  // 7. GET DOCTOR AVAILABLE DATES
  it("should retrieve the doctor's available dates", async () => {

    const response = await supertest(app)
      .get(`/api/availability/doctor/${doctorId}/dates`)
      .query({
        hospitalId: hospitalId,
      });

    console.log("AVAILABLE DATES RESPONSE:", response.body);

    expect(response.status).to.equal(200);
    expect(response.body.success).to.equal(true);

    /*
     * Depending on your controller, the array may be
     * inside data.
     */
    expect(response.body.data).to.exist;
    expect(response.body.data).to.be.an("array");
  });

  // 8. GET DOCTOR AVAILABLE SLOTS

  it("should retrieve the doctor's available slots", async () => {

    const response = await supertest(app)
      .get(`/api/availability/doctor/${doctorId}/slots`)
      .query({
        hospitalId: hospitalId,
        date: appointmentDate,
      });

    console.log("AVAILABLE SLOTS RESPONSE:", response.body);

    expect(response.status).to.equal(200);
    expect(response.body.success).to.equal(true);

    expect(response.body.data).to.exist;
    expect(response.body.data).to.be.an("array");

    /*
     * We created availability from 10:00 to 12:00.
     * Therefore 10:00 should be available.
     */
    const slotExists = response.body.data.some((slot) => {

      if (typeof slot === "string") {
        return slot === appointmentTime;
      }

      if (slot.time) {
        return slot.time === appointmentTime;
      }

      if (slot.startTime) {
        return slot.startTime === appointmentTime;
      }

      return false;
    });

    expect(slotExists).to.equal(true);
  });

  // 9. BOOK ONLINE APPOINTMENT
  it("should book an online appointment", async () => {

    const response = await supertest(app)
      .post("/api/appointments/book")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({
        doctorId: doctorId,
        hospitalId: hospitalId,
        appointmentDate: appointmentDate,
        appointmentTime: appointmentTime,

        reason: "Persistent chest discomfort and fatigue.",

        consultationType: "ONLINE",

        grantMedicalRecordAccess: true,
      });

    console.log("BOOK APPOINTMENT RESPONSE:", response.body);

    expect(response.status).to.equal(201);
    expect(response.body.success).to.equal(true);
    expect(response.body.data).to.exist;

    appointmentId = response.body.data.id;

    expect(appointmentId).to.exist;

    /*
     * New appointment must start in PENDING state.
     */
    expect(response.body.data.status).to.equal("PENDING");

    /*
     * Verify that this is an online consultation.
     */
    expect(response.body.data.consultationType).to.equal("ONLINE");

    /*
     * Because this is an online appointment,
     * the backend should generate a Jitsi room.
     */
    expect(response.body.data.jitsiRoomName).to.exist;
    expect(response.body.data.jitsiMeetingUrl).to.exist;

    console.log("APPOINTMENT ID:", appointmentId);
    console.log("JITSI ROOM:", response.body.data.jitsiRoomName);
    console.log("JITSI URL:", response.body.data.jitsiMeetingUrl);
  });


  // =========================================================
  // 10. PATIENT GETS HIS/HER APPOINTMENTS
  // =========================================================
  it("should retrieve the patient's appointments", async () => {

    const response = await supertest(app)
      .get("/api/appointments/my")
      .set("Authorization", `Bearer ${patientToken}`);

    console.log("PATIENT APPOINTMENTS RESPONSE:", response.body);

    expect(response.status).to.equal(200);

    expect(response.body.data).to.exist;
    expect(response.body.data).to.be.an("array");

    const appointment = response.body.data.find(
      (item) => item.id === appointmentId
    );

    expect(appointment).to.exist;
    expect(appointment.status).to.equal("PENDING");
  });


  // =========================================================
  // 11. DOCTOR GETS HIS/HER APPOINTMENTS
  // =========================================================
  it("should retrieve the doctor's appointments", async () => {

    const response = await supertest(app)
      .get("/api/appointments/my")
      .set("Authorization", `Bearer ${doctorToken}`);

    console.log("DOCTOR APPOINTMENTS RESPONSE:", response.body);

    expect(response.status).to.equal(200);

    expect(response.body.data).to.exist;
    expect(response.body.data).to.be.an("array");

    const appointment = response.body.data.find(
      (item) => item.id === appointmentId
    );

    expect(appointment).to.exist;
    expect(appointment.status).to.equal("PENDING");
  });


  // =========================================================
  // 11b. DOCTOR CONFIRMS THE APPOINTMENT (PENDING → CONFIRMED)
  // =========================================================
  it("should allow the doctor to confirm the appointment", async () => {

    const response = await supertest(app)
      .patch(`/api/appointments/${appointmentId}/status`)
      .set("Authorization", `Bearer ${doctorToken}`)
      .send({ status: "CONFIRMED" });

    console.log("CONFIRM APPOINTMENT RESPONSE:", response.body);

    expect(response.status).to.equal(200);
    expect(response.body.success).to.equal(true);
    expect(response.body.data.status).to.equal("CONFIRMED");
  });


  // 12. DOCTOR STARTS THE CONSULTATION
  it("should allow the doctor to start the consultation", async () => {

    const response = await supertest(app)
      .post(`/api/appointments/${appointmentId}/start`)
      .set("Authorization", `Bearer ${doctorToken}`);

    console.log("START CONSULTATION RESPONSE:", response.body);

    expect(response.status).to.equal(200);
    expect(response.body.success).to.equal(true);

    expect(response.body.data).to.exist;

    /*
     * Appointment must now be IN_PROCESS.
     */
    expect(response.body.data.status).to.equal("IN_PROCESS");

    /*
     * Verify consultation start time.
     */
    expect(response.body.data.startedAt).to.exist;

    /*
     * Verify Jitsi information.
     */
    expect(response.body.data.jitsiRoomName).to.exist;
    expect(response.body.data.jitsiMeetingUrl).to.exist;

    console.log(
      "CONSULTATION STARTED:",
      response.body.data.status
    );
  });


  // =========================================================
  // 13. PATIENT JOINS ONLINE CONSULTATION
  // =========================================================
  it("should allow the patient to join the online consultation", async () => {

    const response = await supertest(app)
      .get(`/api/appointments/${appointmentId}/join`)
      .set("Authorization", `Bearer ${patientToken}`);

    console.log("JOIN CONSULTATION RESPONSE:", response.body);

    expect(response.status).to.equal(200);
    expect(response.body.success).to.equal(true);

    expect(response.body.data).to.exist;

    /*
     * Appointment should still be IN_PROCESS.
     */
    expect(response.body.data.status).to.equal("IN_PROCESS");

    /*
     * Verify Jitsi information returned to the patient.
     */
    expect(response.body.data.jitsiRoomName).to.exist;
    expect(response.body.data.jitsiMeetingUrl).to.exist;

    console.log(
      "PATIENT JOINED JITSI:",
      response.body.data.jitsiMeetingUrl
    );
  });

  // 14. DOCTOR ENDS THE CONSULTATION
  it("should allow the doctor to end the consultation", async () => {

    const response = await supertest(app)
      .post(`/api/appointments/${appointmentId}/end`)
      .set("Authorization", `Bearer ${doctorToken}`);

    console.log("END CONSULTATION RESPONSE:", response.body);

    expect(response.status).to.equal(200);
    expect(response.body.success).to.equal(true);

    expect(response.body.data).to.exist;

    /*
     * Final state must be TERMINATED.
     */
    expect(response.body.data.status).to.equal("TERMINATED");

    /*
     * Verify termination time.
     */
    expect(response.body.data.terminatedAt).to.exist;

    console.log(
      "FINAL APPOINTMENT STATUS:",
      response.body.data.status
    );
  });

  // 15. VERIFY FINAL APPOINTMENT STATE

  it("should retrieve the terminated appointment", async () => {

    const response = await supertest(app)
      .get(`/api/appointments/${appointmentId}`)
      .set("Authorization", `Bearer ${patientToken}`);

    console.log("FINAL APPOINTMENT RESPONSE:", response.body);

    expect(response.status).to.equal(200);
    expect(response.body.success).to.equal(true);

    expect(response.body.data).to.exist;

    expect(response.body.data.id).to.equal(appointmentId);

    expect(response.body.data.status).to.equal("TERMINATED");

    expect(response.body.data.consultationType).to.equal("ONLINE");

    expect(response.body.data.startedAt).to.exist;
    expect(response.body.data.terminatedAt).to.exist;
  });

  after(async () => {
    if (appointmentId) await Appointment.destroy({ where: { id: appointmentId } });
    if (availabilityId) await Availability.destroy({ where: { id: availabilityId } });
  });

});

describe("Appointment API", function () {
  this.timeout(15000);
  let patient;
  let doctor;
  let hospital;
  let availability;
  let appointment;
  let patientToken;
  let doctorToken;

  before(async () => {
    await connectDB();
    initAssociations();

    const password = await bcrypt.hash("TestPassword123!", 10);
    const suffix = Date.now();

    patient = await User.create({
      name: "Appointment Test Patient",
      email: `appointment-patient-${suffix}@example.com`,
      phone: "+237690000101",
      password,
      role: "PATIENT",
      accountStatus: "APPROVED",
    });

    doctor = await User.create({
      name: "Appointment Test Doctor",
      email: `appointment-doctor-${suffix}@example.com`,
      phone: "+237690000102",
      password,
      role: "DOCTOR",
      specialty: "General Practice",
      professionalRegistrationNumber: `TEST-${suffix}`,
      accountStatus: "APPROVED",
      consultationFee: 5000,
    });

    hospital = await Hospital.create({
      name: `Appointment Test Hospital ${suffix}`,
      address: "1 Test Street",
      city: "Yaounde",
      status: "approved",
    });

    await HospitalMember.create({
      hospitalId: hospital.id,
      userId: doctor.id,
      role: "doctor",
      status: "active",
      joinedAt: new Date(),
    });

    const date = new Date();
    date.setDate(date.getDate() + 7);
    const appointmentDate = date.toISOString().slice(0, 10);
    availability = await Availability.create({
      doctorId: doctor.id,
      hospitalId: hospital.id,
      date: appointmentDate,
      startTime: "10:00",
      endTime: "12:00",
      isAvailable: true,
    });

    const login = async (email) => {
      const response = await supertest(app)
        .post("/api/users/login")
        .send({ email, password: "TestPassword123!" });
      expect(response.status).to.equal(200);
      return response.body.token;
    };

    patientToken = await login(patient.email);
    doctorToken = await login(doctor.email);
  });

  after(async () => {
    if (appointment) {
      await Notification.destroy({ where: { appointmentId: appointment.id } });
      await MedicalRecordAccess.destroy({ where: { patientId: patient.id, doctorId: doctor.id } });
    }
    if (appointment) await Appointment.destroy({ where: { id: appointment.id } });
    if (availability) await availability.destroy();
    if (doctor && hospital) await HospitalMember.destroy({ where: { hospitalId: hospital.id, userId: doctor.id } });
    if (hospital) await hospital.destroy();
    if (patient) await patient.destroy();
    if (doctor) await doctor.destroy();
    await sequelize.close();
  });

  it("books and retrieves an online appointment", async () => {
    const date = availability.date;
    const response = await supertest(app)
      .post("/api/appointments/book")
      .set("Authorization", `Bearer ${patientToken}`)
      .send({
        doctorId: doctor.id,
        hospitalId: hospital.id,
        appointmentDate: date,
        appointmentTime: "10:00",
        reason: "Routine check-up",
        consultationType: "ONLINE",
        grantMedicalRecordAccess: true,
      });

    expect(response.status).to.equal(201);
    expect(response.body.success).to.equal(true);
    expect(response.body.data).to.exist;
    expect(response.body.data.status).to.equal("PENDING");
    expect(response.body.data.patientId).to.equal(patient.id);
    expect(response.body.data.doctorId).to.equal(doctor.id);
    expect(response.body.data.jitsiRoomName).to.exist;
    expect(response.body.data.jitsiMeetingUrl).to.exist;

    appointment = response.body.data;
  });

  it("confirms the appointment", async () => {
    const response = await supertest(app)
      .patch(`/api/appointments/${appointment.id}/status`)
      .set("Authorization", `Bearer ${doctorToken}`)
      .send({ status: "CONFIRMED" });

    expect(response.status).to.equal(200);
    expect(response.body.data.status).to.equal("CONFIRMED");
  });

  it("returns the appointment to both patient and doctor", async () => {
    const patientResponse = await supertest(app)
      .get(`/api/appointments/${appointment.id}`)
      .set("Authorization", `Bearer ${patientToken}`);
    const doctorResponse = await supertest(app)
      .get(`/api/appointments/${appointment.id}`)
      .set("Authorization", `Bearer ${doctorToken}`);

    expect(patientResponse.status).to.equal(200);
    expect(doctorResponse.status).to.equal(200);
    expect(patientResponse.body.data.id).to.equal(appointment.id);
    expect(doctorResponse.body.data.id).to.equal(appointment.id);
  });

  it("allows the approved doctor to start and the patient to join", async () => {
    const startResponse = await supertest(app)
      .post(`/api/appointments/${appointment.id}/start`)
      .set("Authorization", `Bearer ${doctorToken}`);

    expect(startResponse.status).to.equal(200);
    expect(startResponse.body.data.status).to.equal("IN_PROCESS");

    const joinResponse = await supertest(app)
      .get(`/api/appointments/${appointment.id}/join`)
      .set("Authorization", `Bearer ${patientToken}`);

    expect(joinResponse.status).to.equal(200);
    expect(joinResponse.body.data.status).to.equal("IN_PROCESS");
  });
});