import PDFDocument from "pdfkit";

const COLORS = {
  ink: "#17332d",
  muted: "#5d706a",
  teal: "#27aeb3",
  pale: "#eef9f8",
  line: "#c8e1df",
  white: "#ffffff",
};

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 42;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const FOOTER_TOP = PAGE_HEIGHT - 58;

function value(text, fallback = "Not provided") {
  if (text === null || text === undefined || String(text).trim() === "") {
    return fallback;
  }
  return String(text).trim();
}

function cleanDoctorName(name) {
  return value(name, "Unknown doctor").replace(/^Dr\.\s*/i, "");
}

function displayDate(date) {
  if (!date) return "Not provided";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return String(date);
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function drawHeader(doc, hospital, doctor) {
  doc.save();
  doc.fillColor(COLORS.pale).rect(0, 0, PAGE_WIDTH, 128).fill();
  doc.fillColor(COLORS.teal).rect(0, 126, PAGE_WIDTH, 3).fill();

  doc.fillColor(COLORS.teal).circle(MARGIN + 24, 43, 22).fill();
  doc.fillColor(COLORS.white).font("Helvetica-Bold").fontSize(15).text("M", MARGIN + 17, 34, {
    width: 14,
    align: "center",
  });

  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(17).text(value(hospital?.name, "Healthcare Facility"), MARGIN + 58, 25, {
    width: 260,
  });
  doc.fillColor(COLORS.muted).font("Helvetica").fontSize(8.5).text(value(hospital?.address, "Address not provided"), MARGIN + 58, 50, {
    width: 260,
  });
  doc.text([hospital?.city, hospital?.phone, hospital?.email].filter(Boolean).join("  | ") || "Contact information not provided", MARGIN + 58, 64, {
    width: 270,
  });

  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(9).text(`DR. ${cleanDoctorName(doctor?.name)}`, 390, 30, {
    width: 163,
    align: "right",
  });
  doc.fillColor(COLORS.muted).font("Helvetica").fontSize(8.5).text(value(doctor?.specialty, "Medical practitioner"), 390, 48, {
    width: 163,
    align: "right",
  });
  if (doctor?.professionalRegistrationNumber) {
    doc.text(`Reg. ${doctor.professionalRegistrationNumber}`, 390, 64, {
      width: 163,
      align: "right",
    });
  }

  doc.strokeColor(COLORS.teal).lineWidth(1.4).moveTo(MARGIN, 103).lineTo(180, 103).lineTo(191, 96).lineTo(202, 108).lineTo(213, 79).lineTo(224, 113).lineTo(239, 90).lineTo(251, 103).lineTo(310, 103).stroke();
  doc.restore();
}

function drawFooter(doc, recordNumber, pageNumber) {
  const footerY = PAGE_HEIGHT - 42;
  doc.save();
  doc.strokeColor(COLORS.line).lineWidth(0.8).moveTo(MARGIN, footerY - 8).lineTo(PAGE_WIDTH - MARGIN, footerY - 8).stroke();
  doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.5).text(`${recordNumber}  |  Confidential medical information`, MARGIN, footerY, {
    width: 250,
    lineBreak: false,
  });
  doc.text(`Generated ${displayDate(new Date())}  |  Page ${pageNumber}`, PAGE_WIDTH - MARGIN - 210, footerY, {
    width: 210,
    align: "right",
    lineBreak: false,
  });
  doc.restore();
}

function drawSection(doc, title, content) {
  const text = value(content);
  const textHeight = doc.heightOfString(text, {
    width: CONTENT_WIDTH - 28,
    lineGap: 3,
  });
  const boxHeight = Math.max(53, textHeight + 35);
  if (doc.y + boxHeight > FOOTER_TOP - 10) {
    doc.addPage();
  }

  const top = doc.y;
  doc.fillColor(COLORS.pale).roundedRect(MARGIN, top, CONTENT_WIDTH, 22, 3).fill();
  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(9).text(title.toUpperCase(), MARGIN + 12, top + 7, {
    width: CONTENT_WIDTH - 24,
  });
  doc.strokeColor(COLORS.line).lineWidth(0.7).roundedRect(MARGIN, top, CONTENT_WIDTH, boxHeight, 3).stroke();
  doc.fillColor(COLORS.ink).font("Helvetica").fontSize(9.5).text(text, MARGIN + 14, top + 32, {
    width: CONTENT_WIDTH - 28,
    lineGap: 3,
  });
  doc.y = top + boxHeight + 10;
}

function drawInfoGrid(doc, title, items) {
  const rowHeight = 28;
  const rows = Math.ceil(items.length / 2);
  const boxHeight = 26 + rows * rowHeight;
  if (doc.y + boxHeight > FOOTER_TOP - 10) doc.addPage();
  const top = doc.y;

  doc.fillColor(COLORS.pale).roundedRect(MARGIN, top, CONTENT_WIDTH, 22, 3).fill();
  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(9).text(title.toUpperCase(), MARGIN + 12, top + 7);
  doc.strokeColor(COLORS.line).lineWidth(0.7).roundedRect(MARGIN, top, CONTENT_WIDTH, boxHeight, 3).stroke();

  items.forEach(([label, itemValue], index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = MARGIN + 14 + column * (CONTENT_WIDTH / 2);
    const y = top + 34 + row * rowHeight;
    doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.5).text(label.toUpperCase(), x, y, {
      width: CONTENT_WIDTH / 2 - 28,
    });
    doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(9).text(value(itemValue), x, y + 10, {
      width: CONTENT_WIDTH / 2 - 28,
    });
  });
  doc.y = top + boxHeight + 12;
}

function drawSignature(doc, doctorName) {
  if (doc.y + 94 > FOOTER_TOP - 6) doc.addPage();
  const top = doc.y + 8;
  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(9).text("CLINICIAN AUTHORIZATION", MARGIN, top);
  doc.strokeColor(COLORS.line).lineWidth(0.8).moveTo(MARGIN, top + 68).lineTo(MARGIN + 190, top + 68).stroke();
  doc.moveTo(PAGE_WIDTH - MARGIN - 190, top + 68).lineTo(PAGE_WIDTH - MARGIN, top + 68).stroke();
  doc.fillColor(COLORS.muted).font("Helvetica").fontSize(8).text(`Dr. ${cleanDoctorName(doctorName)}`, MARGIN, top + 74);
  doc.text("Signature", PAGE_WIDTH - MARGIN - 190, top + 74, { width: 190, align: "center" });
  doc.y = top + 94;
}

export function createMedicalRecordPdf(record, hospital) {
  const recordNumber = `MR-${new Date(record.createdAt || Date.now()).getFullYear()}-${String(record.id).padStart(6, "0")}`;
  const doctor = record.doctor;
  const patient = record.patient;
  const appointment = record.appointment;
  const doc = new PDFDocument({ size: "A4", margins: { top: 148, bottom: 68, left: MARGIN, right: MARGIN }, bufferPages: true });

  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(22).text("MEDICAL RECORD", MARGIN, 150);
  doc.fillColor(COLORS.teal).font("Helvetica-Bold").fontSize(9).text(recordNumber, MARGIN, 179);
  doc.fillColor(COLORS.muted).font("Helvetica").fontSize(8.5).text(`Record date: ${displayDate(record.createdAt)}`, PAGE_WIDTH - MARGIN - 170, 179, {
    width: 170,
    align: "right",
  });
  doc.moveTo(MARGIN, 195).lineTo(PAGE_WIDTH - MARGIN, 195).strokeColor(COLORS.line).stroke();
  doc.y = 210;

  drawInfoGrid(doc, "Patient Information", [
    ["Full name", patient?.name],
    ["Patient ID", patient?.id],
    ["Phone", patient?.phone],
    ["Email", patient?.email],
  ]);

  drawInfoGrid(doc, "Consultation Information", [
    ["Doctor", `Dr. ${cleanDoctorName(doctor?.name)}`],
    ["Specialty", doctor?.specialty],
    ["Appointment date", appointment?.appointmentDate],
    ["Appointment time", appointment?.appointmentTime],
    ["Consultation type", appointment?.consultationType],
    ["Appointment reference", appointment?.id],
    ["Hospital", hospital?.name],
  ]);

  [
    ["Symptoms", record.symptoms],
    ["Clinical Observations", record.observations],
    ["Diagnosis", record.diagnosis],
    ["Treatment", record.treatment],
    [
      "Prescription",
      record.structuredPrescription?.items?.length
        ? record.structuredPrescription.items
            .map((item) => `${item.medicationName} | ${item.dosage} | ${item.route || "Route not provided"} | ${item.frequency} | ${item.duration} | ${item.quantity || "Quantity not provided"}${item.instructions ? `\nInstructions: ${item.instructions}` : ""}`)
            .join("\n\n")
        : record.prescription,
    ],
    ["Doctor's Notes", record.doctorNotes],
    ["Recommendations", record.recommendations],
  ].forEach(([title, content]) => drawSection(doc, title, content));

  drawSignature(doc, doctor?.name);
  const pageRange = doc.bufferedPageRange();
  for (let pageIndex = 0; pageIndex < pageRange.count; pageIndex += 1) {
    doc.switchToPage(pageRange.start + pageIndex);
    doc.y = 0;
    drawHeader(doc, hospital, doctor);
    doc.y = 0;
    drawFooter(doc, recordNumber, pageIndex + 1);
  }
  return { doc, recordNumber };
}
