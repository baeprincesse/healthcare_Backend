// import nodemailer from "nodemailer";

// let transporter = null;

// function getTransporter() {
//   if (transporter) return transporter;

//   transporter = nodemailer.createTransport({
//     host: process.env.EMAIL_HOST,
//     port: Number(process.env.EMAIL_PORT || 587),
//     secure: Number(process.env.EMAIL_PORT) === 465,
//     auth: {
//       user: process.env.EMAIL_USER,
//       pass: process.env.EMAIL_PASSWORD,
//     },
//   });

//   return transporter;
// }

// function getAppName() {
//   return process.env.APP_NAME || "MediCare";
// }

// function getAppUrl() {
//   return process.env.APP_URL || "http://localhost:5173";
// }

// export async function sendAccountConfirmationEmail(user, extra = {}) {
//   const appName = getAppName();
//   const appUrl = getAppUrl();

//   let roleLine = "";
//   if (user.role === "patient") {
//     roleLine = "You can now log in and book appointments with available doctors.";
//   } else if (user.role === "doctor") {
//     roleLine = `Account type: Doctor${extra.specialty ? `\nSpecialty: ${extra.specialty}` : ""}`;
//   } else if (user.role === "hospital_admin") {
//     roleLine = `Hospital: ${extra.hospitalName || "Your Hospital"}\nYou can now access your hospital administration dashboard.`;
//   }

//   const html = `
//     <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
//       <h2 style="color: #059669;">Welcome to ${appName}</h2>
//       <p>Hello ${user.name},</p>
//       <p>Your account has been successfully created.</p>
//       ${roleLine ? `<p>${roleLine.replace(/\n/g, "<br>")}</p>` : ""}
//       <p style="margin-top: 20px;">
//         <a href="${appUrl}/login" style="background: #059669; color: white; padding: 10px 20px; text-decoration: none; border-radius: 6px;">Log In</a>
//       </p>
//       <p style="margin-top: 30px; font-size: 12px; color: #666;">Thank you.</p>
//     </div>
//   `;

//   try {
//     await getTransporter().sendMail({
//       from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
//       to: user.email,
//       subject: `Welcome to ${appName} - Account Created`,
//       html,
//     });
//     return { success: true };
//   } catch (error) {
//     console.error("Email send error (account confirmation):", error.message);
//     return { success: false, error: error.message };
//   }
// }

// export async function sendConsultationStartedEmail(patient, appointment, doctor) {
//   const appName = getAppName();
//   const appUrl = getAppUrl();
//   const joinUrl = `${appUrl}/video-consultation/${appointment.id}`;

//   const html = `
//     <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
//       <h2 style="color: #059669;">Your Online Consultation Has Started</h2>
//       <p>Hello ${patient.name},</p>
//       <p>Dr. ${doctor.name} has started your scheduled online consultation.</p>
//       <div style="background: #f5f7f6; padding: 15px; border-radius: 8px; margin: 15px 0;">
//         <p style="margin: 5px 0;"><strong>Doctor:</strong> Dr. ${doctor.name}</p>
//         ${doctor.specialty ? `<p style="margin: 5px 0;"><strong>Specialty:</strong> ${doctor.specialty}</p>` : ""}
//         <p style="margin: 5px 0;"><strong>Date:</strong> ${appointment.appointmentDate}</p>
//         <p style="margin: 5px 0;"><strong>Time:</strong> ${appointment.appointmentTime}</p>
//       </div>
//       <p>You can now join your video consultation from your healthcare dashboard.</p>
//       <p style="margin-top: 20px;">
//         <a href="${joinUrl}" style="background: #059669; color: white; padding: 10px 20px; text-decoration: none; border-radius: 6px;">Join Video Consultation</a>
//       </p>
//       <p style="margin-top: 30px; font-size: 12px; color: #666;">Thank you.</p>
//     </div>
//   `;

//   try {
//     await getTransporter().sendMail({
//       from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
//       to: patient.email,
//       subject: `Your Online Consultation Has Started - ${appName}`,
//       html,
//     });
//     return { success: true };
//   } catch (error) {
//     console.error("Email send error (consultation started):", error.message);
//     return { success: false, error: error.message };
//   }
// }



// import nodemailer from "nodemailer";

// let transporter = null;

// /**
//  * Create the Nodemailer transporter
//  */
// function getTransporter() {
//   if (transporter) {
//     return transporter;
//   }

//   // Check required environment variables
//   if (!process.env.EMAIL_HOST) {
//     throw new Error("EMAIL_HOST is missing from .env");
//   }

//   if (!process.env.EMAIL_USER) {
//     throw new Error("EMAIL_USER is missing from .env");
//   }

//   if (!process.env.EMAIL_PASSWORD) {
//     throw new Error("EMAIL_PASSWORD is missing from .env");
//   }

//   const port = Number(process.env.EMAIL_PORT || 587);
//   const secure = String(process.env.EMAIL_SECURE || "").toLowerCase() === "true"
//     || (!process.env.EMAIL_SECURE && port === 465);

//   transporter = nodemailer.createTransport({
//     host: process.env.EMAIL_HOST,
//     port,
//     secure,

//     auth: {
//       user: process.env.EMAIL_USER,
//       pass: process.env.EMAIL_PASSWORD,
//     },

//     tls: { rejectUnauthorized: true },
//   });

//   return transporter;
// }

// /**
//  * Get application name
//  */
// function getAppName() {
//   return process.env.APP_NAME || "MediCare";
// }

// /**
//  * Get frontend URL
//  */
// function getAppUrl() {
//   return process.env.APP_URL || "http://localhost:5173";
// }

// /**
//  * Test SMTP connection
//  */
// export async function verifyEmailConnection() {
//   try {
//     console.log(`Checking SMTP configuration for ${process.env.EMAIL_HOST}...`);

//     const mailer = getTransporter();

//     await mailer.verify();

//     console.log("----------------------------------------");
//     console.log("✅ SMTP connection successful");
//     console.log(`📧 Email account: ${process.env.EMAIL_USER}`);
//     console.log("----------------------------------------");

//     return true;
//   } catch (error) {
//     console.error("----------------------------------------");
//     console.error("❌ SMTP connection failed");
//     console.error("Error:", error.message);
//     console.error("----------------------------------------");

//     return false;
//   }
// }

// /**
//  * Send account confirmation email
//  */
// export async function sendAccountConfirmationEmail(user, extra = {}) {
//   try {
//     if (!user) {
//       throw new Error("User object is missing");
//     }

//     if (!user.email) {
//       throw new Error("User email is missing");
//     }

//     const appName = getAppName();
//     const appUrl = getAppUrl();

//     let roleContent = "";

//     if (user.role === "patient") {
//       roleContent = `
//         <p>
//           You can now log in and book appointments
//           with available doctors.
//         </p>
//       `;
//     }

//     if (user.role === "doctor") {
//       roleContent = `
//         <p>
//           <strong>Account type:</strong> Doctor
//         </p>

//         ${
//           extra.specialty
//             ? `
//               <p>
//                 <strong>Specialty:</strong>
//                 ${extra.specialty}
//               </p>
//             `
//             : ""
//         }
//       `;
//     }

//     if (user.role === "hospital_admin") {
//       roleContent = `
//         ${
//           extra.hospitalName
//             ? `
//               <p>
//                 <strong>Hospital:</strong>
//                 ${extra.hospitalName}
//               </p>
//             `
//             : ""
//         }

//         <p>
//           You can now access your hospital administration dashboard.
//         </p>
//       `;
//     }

//     const loginUrl = `${appUrl}/login`;

//     const html = `
//       <!DOCTYPE html>

//       <html>
//         <head>
//           <meta charset="UTF-8" />
//           <title>Welcome to ${appName}</title>
//         </head>

//         <body
//           style="
//             margin: 0;
//             padding: 0;
//             background: #f5f7f6;
//             font-family: Arial, Helvetica, sans-serif;
//           "
//         >

//           <div
//             style="
//               max-width: 600px;
//               margin: 40px auto;
//               background: white;
//               padding: 30px;
//               border-radius: 12px;
//             "
//           >

//             <h2 style="color: #059669;">
//               Welcome to ${appName}
//             </h2>

//             <p>
//               Hello <strong>${user.name}</strong>,
//             </p>

//             <p>
//               Your account has been successfully created.
//             </p>

//             ${roleContent}

//             <div style="margin-top: 30px;">

//               <a
//                 href="${loginUrl}"
//                 style="
//                   display: inline-block;
//                   background: #059669;
//                   color: white;
//                   padding: 12px 24px;
//                   text-decoration: none;
//                   border-radius: 6px;
//                   font-weight: bold;
//                 "
//               >
//                 Log In
//               </a>

//             </div>

//             <p
//               style="
//                 margin-top: 30px;
//                 font-size: 12px;
//                 color: #777;
//               "
//             >
//               Thank you for using ${appName}.
//             </p>

//           </div>

//         </body>
//       </html>
//     `;

//     console.log("----------------------------------------");
//     console.log("📧 Sending account confirmation email...");
//     console.log(`To: ${user.email}`);
//     console.log(`From: ${process.env.EMAIL_FROM || process.env.EMAIL_USER}`);

//     const mailer = getTransporter();

//     const info = await mailer.sendMail({
//       from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
//       to: user.email,
//       subject: `Welcome to ${appName} - Account Created`,
//       html,
//     });

//     console.log("✅ Email sent successfully");
//     console.log(`Message ID: ${info.messageId}`);
//     console.log("----------------------------------------");

//     return {
//       success: true,
//       messageId: info.messageId,
//     };
//   } catch (error) {
//     console.error("----------------------------------------");
//     console.error("❌ Account confirmation email failed");
//     console.error("Error:", error.message);
//     console.error("----------------------------------------");

//     return {
//       success: false,
//       error: error.message,
//     };
//   }
// }

// /**
//  * Send consultation started email
//  */
// export async function sendConsultationStartedEmail(
//   patient,
//   appointment,
//   doctor
// ) {
//   try {
//     if (!patient?.email) {
//       throw new Error("Patient email is missing");
//     }

//     const appName = getAppName();
//     const appUrl = getAppUrl();

//     const joinUrl =
//       `${appUrl}/video-consultation/${appointment.id}`;

//     const html = `
//       <!DOCTYPE html>

//       <html>
//         <head>
//           <meta charset="UTF-8" />
//           <title>Online Consultation Started</title>
//         </head>

//         <body
//           style="
//             margin: 0;
//             padding: 0;
//             background: #f5f7f6;
//             font-family: Arial, Helvetica, sans-serif;
//           "
//         >

//           <div
//             style="
//               max-width: 600px;
//               margin: 40px auto;
//               background: white;
//               padding: 30px;
//               border-radius: 12px;
//             "
//           >

//             <h2 style="color: #059669;">
//               Your Online Consultation Has Started
//             </h2>

//             <p>
//               Hello <strong>${patient.name}</strong>,
//             </p>

//             <p>
//               Dr. <strong>${doctor.name}</strong>
//               has started your scheduled online consultation.
//             </p>

//             <div
//               style="
//                 background: #f5f7f6;
//                 padding: 20px;
//                 border-radius: 8px;
//                 margin: 20px 0;
//               "
//             >

//               <p>
//                 <strong>Doctor:</strong>
//                 Dr. ${doctor.name}
//               </p>

//               ${
//                 doctor.specialty
//                   ? `
//                     <p>
//                       <strong>Specialty:</strong>
//                       ${doctor.specialty}
//                     </p>
//                   `
//                   : ""
//               }

//               <p>
//                 <strong>Date:</strong>
//                 ${appointment.appointmentDate}
//               </p>

//               <p>
//                 <strong>Time:</strong>
//                 ${appointment.appointmentTime}
//               </p>

//             </div>

//             <p>
//               Your doctor has started the consultation.
//               Click the button below to join the video consultation.
//             </p>

//             <div style="margin-top: 30px;">

//               <a
//                 href="${joinUrl}"
//                 style="
//                   display: inline-block;
//                   background: #059669;
//                   color: white;
//                   padding: 12px 24px;
//                   text-decoration: none;
//                   border-radius: 6px;
//                   font-weight: bold;
//                 "
//               >
//                 Join Video Consultation
//               </a>

//             </div>

//             <p
//               style="
//                 margin-top: 30px;
//                 font-size: 12px;
//                 color: #777;
//               "
//             >
//               This is an automated message from ${appName}.
//             </p>

//           </div>

//         </body>
//       </html>
//     `;

//     console.log("----------------------------------------");
//     console.log("📧 Sending consultation email...");
//     console.log(`To: ${patient.email}`);

//     const mailer = getTransporter();

//     const info = await mailer.sendMail({
//       from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
//       to: patient.email,
//       subject: `Your Online Consultation Has Started - ${appName}`,
//       html,
//     });

//     console.log("✅ Consultation email sent successfully");
//     console.log(`Message ID: ${info.messageId}`);
//     console.log("----------------------------------------");

//     return {
//       success: true,
//       messageId: info.messageId,
//     };
//   } catch (error) {
//     console.error("----------------------------------------");
//     console.error("❌ Consultation email failed");
//     console.error("Error:", error.message);
//     console.error("----------------------------------------");

//     return {
//       success: false,
//       error: error.message,
//     };
//   }
// }

// export async function sendPasswordResetEmail(user, resetUrl) {
//   try {
//     if (!user?.email) throw new Error("User email is missing");

//     const appName = getAppName();
//     const html = `
//       <!DOCTYPE html>
//       <html>
//         <body style="margin:0;padding:0;background:#f5f7f6;font-family:Arial,Helvetica,sans-serif;color:#152420;">
//           <div style="max-width:600px;margin:40px auto;background:#fff;padding:30px;border-radius:12px;">
//             <h2 style="color:#059669;">Password Reset Request</h2>
//             <p>Hello <strong>${user.name || "there"}</strong>,</p>
//             <p>We received a request to reset your ${appName} password.</p>
//             <p style="margin:28px 0;"><a href="${resetUrl}" style="display:inline-block;background:#059669;color:#fff;padding:12px 24px;text-decoration:none;border-radius:6px;font-weight:bold;">Reset Password</a></p>
//             <p>This link expires in 30 minutes and can only be used once.</p>
//             <p>If you did not request this reset, you can safely ignore this email. Your password will not change.</p>
//             <p style="margin-top:30px;font-size:12px;color:#777;">For your security, never share this link with anyone.</p>
//           </div>
//         </body>
//       </html>
//     `;

//     const info = await getTransporter().sendMail({
//       from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
//       to: user.email,
//       subject: "Password Reset Request",
//       html,
//     });

//     return { success: true, messageId: info.messageId };
//   } catch (error) {
//     console.error("Password reset email failed:", error.message);
//     return { success: false, error: error.message };
//   }
// }

import nodemailer from "nodemailer";

let transporter = null;

/**
 * Create and cache the Nodemailer transporter
 */
function getTransporter() {
  if (transporter) {
    return transporter;
  }

  // Validate required environment variables
  if (!process.env.EMAIL_HOST) {
    throw new Error("EMAIL_HOST is missing from .env");
  }

  if (!process.env.EMAIL_USER) {
    throw new Error("EMAIL_USER is missing from .env");
  }

  if (!process.env.EMAIL_PASSWORD) {
    throw new Error("EMAIL_PASSWORD is missing from .env");
  }

  const port = Number(process.env.EMAIL_PORT || 587);

  const secure =
    String(process.env.EMAIL_SECURE || "").toLowerCase() === "true";

  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port,
    secure,

    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
  });

  return transporter;
}

/**
 * Application name
 */
function getAppName() {
  return process.env.APP_NAME || "MediCare";
}

/**
 * Frontend URL
 */
function getAppUrl() {
  return process.env.APP_URL || "http://localhost:5173";
}

/**
 * Verify Brevo SMTP configuration
 *
 * IMPORTANT:
 * Never print the actual SMTP password/key.
 */
export async function verifyEmailConnection() {
  try {
    console.log("========================================");
    console.log("BREVO SMTP CONFIGURATION");
    console.log("========================================");

    console.log("HOST:", process.env.EMAIL_HOST);
    console.log("PORT:", process.env.EMAIL_PORT);
    console.log("SECURE:", process.env.EMAIL_SECURE);
    console.log("USER:", process.env.EMAIL_USER);

    console.log(
      "PASSWORD EXISTS:",
      Boolean(process.env.EMAIL_PASSWORD)
    );

    console.log(
      "PASSWORD LENGTH:",
      process.env.EMAIL_PASSWORD
        ? process.env.EMAIL_PASSWORD.length
        : 0
    );

    console.log("FROM:", process.env.EMAIL_FROM);

    console.log("========================================");

    const mailer = getTransporter();

    await mailer.verify();

    console.log(" BREVO SMTP AUTHENTICATION SUCCESSFUL");
    console.log("========================================");

    return true;
  } catch (error) {
    console.error("========================================");
    console.error(" BREVO SMTP AUTHENTICATION FAILED");
    console.error("Error:", error.message);
    console.error("========================================");

    return false;
  }
}

/**
 * Send account confirmation email
 */
export async function sendAccountConfirmationEmail(
  user,
  extra = {}
) {
  try {
    if (!user) {
      throw new Error("User object is missing");
    }

    if (!user.email) {
      throw new Error("User email is missing");
    }

    const appName = getAppName();
    const appUrl = getAppUrl();

    let roleContent = "";

    if (user.role === "PATIENT") {
      roleContent = `
        <p>
          You can now log in and book appointments
          with available doctors.
        </p>
      `;
    }

    if (user.role === "DOCTOR") {
      roleContent = `
        <p>
          <strong>Account type:</strong> Doctor
        </p>

        ${
          extra.specialty
            ? `
              <p>
                <strong>Specialty:</strong>
                ${extra.specialty}
              </p>
            `
            : ""
        }
      `;
    }

    if (user.role === "HEAD_ADMINISTRATOR") {
      roleContent = `
        ${
          extra.hospitalName
            ? `
              <p>
                <strong>Hospital:</strong>
                ${extra.hospitalName}
              </p>
            `
            : ""
        }

        <p>
          You can now access your hospital administration dashboard.
        </p>
      `;
    }

    const loginUrl = `${appUrl}/login`;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8" />
          <title>Welcome to ${appName}</title>
        </head>

        <body
          style="
            margin:0;
            padding:0;
            background:#f5f7f6;
            font-family:Arial,Helvetica,sans-serif;
          "
        >

          <div
            style="
              max-width:600px;
              margin:40px auto;
              background:white;
              padding:30px;
              border-radius:12px;
            "
          >

            <h2 style="color:#059669;">
              Welcome to ${appName}
            </h2>

            <p>
              Hello <strong>${user.name}</strong>,
            </p>

            <p>
              Your account has been successfully created.
            </p>

            ${roleContent}

            <div style="margin-top:30px;">
              <a
                href="${loginUrl}"
                style="
                  display:inline-block;
                  background:#059669;
                  color:white;
                  padding:12px 24px;
                  text-decoration:none;
                  border-radius:6px;
                  font-weight:bold;
                "
              >
                Log In
              </a>
            </div>

            <p
              style="
                margin-top:30px;
                font-size:12px;
                color:#777;
              "
            >
              Thank you for using ${appName}.
            </p>

          </div>

        </body>
      </html>
    `;

    console.log("----------------------------------------");
    console.log("📧 Sending account confirmation email...");
    console.log("To:", user.email);
    console.log(
      "From:",
      process.env.EMAIL_FROM || process.env.EMAIL_USER
    );

    const info = await getTransporter().sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: user.email,
      subject: `Welcome to ${appName} - Account Created`,
      html,
    });

    console.log("✅ Account confirmation email sent");
    console.log("Message ID:", info.messageId);

    return {
      success: true,
      messageId: info.messageId,
    };

  } catch (error) {
    console.error(
      "❌ Account confirmation email failed:",
      error.message
    );

    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Send consultation started email
 */
export async function sendConsultationStartedEmail(
  patient,
  appointment,
  doctor
) {
  try {
    if (!patient?.email) {
      throw new Error("Patient email is missing");
    }

    const appName = getAppName();
    const appUrl = getAppUrl();

    const joinUrl =
      `${appUrl}/video-consultation/${appointment.id}`;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8" />
          <title>Online Consultation Started</title>
        </head>

        <body
          style="
            margin:0;
            padding:0;
            background:#f5f7f6;
            font-family:Arial,Helvetica,sans-serif;
          "
        >

          <div
            style="
              max-width:600px;
              margin:40px auto;
              background:white;
              padding:30px;
              border-radius:12px;
            "
          >

            <h2 style="color:#059669;">
              Your Online Consultation Has Started
            </h2>

            <p>
              Hello <strong>${patient.name}</strong>,
            </p>

            <p>
              Dr. <strong>${doctor.name}</strong>
              has started your scheduled online consultation.
            </p>

            <div
              style="
                background:#f5f7f6;
                padding:20px;
                border-radius:8px;
                margin:20px 0;
              "
            >

              <p>
                <strong>Doctor:</strong>
                Dr. ${doctor.name}
              </p>

              ${
                doctor.specialty
                  ? `
                    <p>
                      <strong>Specialty:</strong>
                      ${doctor.specialty}
                    </p>
                  `
                  : ""
              }

              <p>
                <strong>Date:</strong>
                ${appointment.appointmentDate}
              </p>

              <p>
                <strong>Time:</strong>
                ${appointment.appointmentTime}
              </p>

            </div>

            <p>
              Your doctor has started the consultation.
              Click the button below to join.
            </p>

            <div style="margin-top:30px;">
              <a
                href="${joinUrl}"
                style="
                  display:inline-block;
                  background:#059669;
                  color:white;
                  padding:12px 24px;
                  text-decoration:none;
                  border-radius:6px;
                  font-weight:bold;
                "
              >
                Join Video Consultation
              </a>
            </div>

            <p
              style="
                margin-top:30px;
                font-size:12px;
                color:#777;
              "
            >
              This is an automated message from ${appName}.
            </p>

          </div>

        </body>
      </html>
    `;

    const info = await getTransporter().sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: patient.email,
      subject:
        `Your Online Consultation Has Started - ${appName}`,
      html,
    });

    console.log("✅ Consultation email sent");
    console.log("Message ID:", info.messageId);

    return {
      success: true,
      messageId: info.messageId,
    };

  } catch (error) {
    console.error(
      "❌ Consultation email failed:",
      error.message
    );

    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Send password reset email
 */
export async function sendPasswordResetEmail(
  user,
  resetUrl
) {
  try {
    if (!user?.email) {
      throw new Error("User email is missing");
    }

    if (!resetUrl) {
      throw new Error("Reset URL is missing");
    }

    const appName = getAppName();

    const html = `
      <!DOCTYPE html>

      <html>
        <head>
          <meta charset="UTF-8" />
          <title>Password Reset Request</title>
        </head>

        <body
          style="
            margin:0;
            padding:0;
            background:#f5f7f6;
            font-family:Arial,Helvetica,sans-serif;
            color:#152420;
          "
        >

          <div
            style="
              max-width:600px;
              margin:40px auto;
              background:#fff;
              padding:30px;
              border-radius:12px;
            "
          >

            <h2 style="color:#059669;">
              Password Reset Request
            </h2>

            <p>
              Hello <strong>${user.name || "there"}</strong>,
            </p>

            <p>
              We received a request to reset your
              ${appName} password.
            </p>

            <p style="margin:28px 0;">

              <a
                href="${resetUrl}"
                style="
                  display:inline-block;
                  background:#059669;
                  color:#fff;
                  padding:12px 24px;
                  text-decoration:none;
                  border-radius:6px;
                  font-weight:bold;
                "
              >
                Reset Password
              </a>

            </p>

            <p>
              This link expires in 30 minutes and
              can only be used once.
            </p>

            <p>
              If you did not request this reset,
              you can safely ignore this email.
              Your password will not change.
            </p>

            <p
              style="
                margin-top:30px;
                font-size:12px;
                color:#777;
              "
            >
              For your security, never share this
              link with anyone.
            </p>

          </div>

        </body>
      </html>
    `;

    console.log("----------------------------------------");
    console.log(" Sending password reset email...");
    console.log("To:", user.email);
    console.log(
      "From:",
      process.env.EMAIL_FROM || process.env.EMAIL_USER
    );

    const info = await getTransporter().sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: user.email,
      subject: `Password Reset Request - ${appName}`,
      html,
    });

    console.log(" Password reset email sent");
    console.log("Message ID:", info.messageId);
    console.log("----------------------------------------");

    return {
      success: true,
      messageId: info.messageId,
    };

  } catch (error) {
    console.error("----------------------------------------");
    console.error("Password reset email failed");
    console.error("Error:", error.message);
    console.error("----------------------------------------");

    return {
      success: false,
      error: error.message,
    };
  }
}