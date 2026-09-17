import PDFDocument from "pdfkit";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 44;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const COLORS = {
  ink: "#17332d",
  muted: "#62736e",
  teal: "#25aeb2",
  pale: "#eef9f8",
  line: "#c9e1df",
  navy: "#12345b",
  white: "#ffffff",
};

const textValue = (value, fallback = "Not provided") =>
  value === null || value === undefined || String(value).trim() === ""
    ? fallback
    : String(value).trim();

const doctorName = (name) => textValue(name, "Unknown doctor").replace(/^Dr\.\s*/i, "");

const dateValue = (date) => {
  if (!date) return "Not provided";
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? String(date)
    : parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

function header(doc, prescription, hospital) {
  const doctor = prescription.doctor;
  doc.save();
  doc.fillColor(COLORS.pale).rect(0, 0, PAGE_WIDTH, 132).fill();
  doc.fillColor(COLORS.teal).rect(0, 129, PAGE_WIDTH, 3).fill();
  doc.fillColor(COLORS.teal).circle(MARGIN + 24, 45, 22).fill();
  doc.fillColor(COLORS.white).font("Helvetica-Bold").fontSize(15).text("M", MARGIN + 17, 36, { width: 14, align: "center" });
  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(17).text(textValue(hospital?.name, "Healthcare Facility"), MARGIN + 58, 27, { width: 280 });
  doc.fillColor(COLORS.muted).font("Helvetica").fontSize(8.5).text(textValue(hospital?.address, "Address not provided"), MARGIN + 58, 52, { width: 280 });
  doc.text([hospital?.city, hospital?.phone, hospital?.email].filter(Boolean).join("  | ") || "Contact information not provided", MARGIN + 58, 66, { width: 280 });
  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(9).text(`DR. ${doctorName(doctor?.name)}`, 365, 31, { width: 186, align: "right" });
  doc.fillColor(COLORS.muted).font("Helvetica").fontSize(8.5).text(textValue(doctor?.specialty, "Medical practitioner"), 365, 49, { width: 186, align: "right" });
  if (doctor?.professionalRegistrationNumber) doc.text(`Reg. ${doctor.professionalRegistrationNumber}`, 365, 65, { width: 186, align: "right" });
  doc.strokeColor(COLORS.teal).lineWidth(1.4).moveTo(MARGIN, 105).lineTo(185, 105).lineTo(197, 98).lineTo(209, 110).lineTo(221, 82).lineTo(233, 114).lineTo(248, 91).lineTo(260, 105).lineTo(320, 105).stroke();
  doc.restore();
}

function footer(doc, reference, page) {
  const y = PAGE_HEIGHT - 42;
  doc.save();
  doc.strokeColor(COLORS.line).lineWidth(0.8).moveTo(MARGIN, y - 8).lineTo(PAGE_WIDTH - MARGIN, y - 8).stroke();
  doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.5).text(`${reference}  |  Confidential medical information`, MARGIN, y, { width: 270, lineBreak: false });
  doc.text(`Generated ${dateValue(new Date())}  |  Page ${page}`, PAGE_WIDTH - MARGIN - 190, y, { width: 190, align: "right", lineBreak: false });
  doc.restore();
}

function infoBox(doc, items) {
  const rowHeight = 28;
  const rows = Math.ceil(items.length / 2);
  const height = 24 + rows * rowHeight;
  const top = doc.y;
  doc.fillColor(COLORS.pale).roundedRect(MARGIN, top, CONTENT_WIDTH, 22, 3).fill();
  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(9).text("PATIENT INFORMATION", MARGIN + 12, top + 7);
  doc.strokeColor(COLORS.line).lineWidth(0.7).roundedRect(MARGIN, top, CONTENT_WIDTH, height, 3).stroke();
  items.forEach(([label, item], index) => {
    const x = MARGIN + 14 + (index % 2) * (CONTENT_WIDTH / 2);
    const y = top + 34 + Math.floor(index / 2) * rowHeight;
    doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.5).text(label.toUpperCase(), x, y, { width: CONTENT_WIDTH / 2 - 28 });
    doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(9).text(textValue(item), x, y + 10, { width: CONTENT_WIDTH / 2 - 28 });
  });
  doc.y = top + height + 16;
}

function drawTable(doc, items) {
  const columns = [
    ["Medication", 125], ["Dosage", 65], ["Route", 58], ["Frequency", 82], ["Duration", 68], ["Quantity", 65],
  ];
  const rowHeight = 32;
  const top = doc.y;
  doc.fillColor(COLORS.navy).rect(MARGIN, top, CONTENT_WIDTH, 25).fill();
  let x = MARGIN;
  columns.forEach(([label, width]) => {
    doc.fillColor(COLORS.white).font("Helvetica-Bold").fontSize(7.5).text(label.toUpperCase(), x + 5, top + 8, { width: width - 10 });
    x += width;
  });
  let rowIndex = 0;
  items.forEach((item) => {
    if (top + 25 + rowIndex * rowHeight + rowHeight > PAGE_HEIGHT - 90) {
      doc.addPage();
      doc.y = 148;
      drawTable(doc, items.slice(rowIndex));
      rowIndex = items.length;
      return;
    }
    const index = rowIndex;
    const y = top + 25 + index * rowHeight;
    if (index % 2 === 0) doc.fillColor("#f7fbfb").rect(MARGIN, y, CONTENT_WIDTH, rowHeight).fill();
    doc.strokeColor(COLORS.line).lineWidth(0.5).rect(MARGIN, y, CONTENT_WIDTH, rowHeight).stroke();
    x = MARGIN;
    const values = [item.medicationName, item.dosage, item.route, item.frequency, item.duration, item.quantity];
    columns.forEach(([unused, width], columnIndex) => {
      doc.fillColor(COLORS.ink).font("Helvetica").fontSize(8).text(textValue(values[columnIndex]), x + 5, y + 10, { width: width - 10, height: rowHeight - 8, ellipsis: true });
      x += width;
    });
    rowIndex += 1;
  });
  doc.y = top + 25 + items.length * rowHeight + 14;
}

function section(doc, title, content) {
  if (!content) return;
  const height = doc.heightOfString(String(content), { width: CONTENT_WIDTH - 24, lineGap: 2 }) + 31;
  if (doc.y + height > PAGE_HEIGHT - 90) doc.addPage();
  const top = doc.y;
  doc.fillColor(COLORS.pale).roundedRect(MARGIN, top, CONTENT_WIDTH, 20, 3).fill();
  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(8.5).text(title.toUpperCase(), MARGIN + 10, top + 6);
  doc.strokeColor(COLORS.line).roundedRect(MARGIN, top, CONTENT_WIDTH, height, 3).stroke();
  doc.fillColor(COLORS.ink).font("Helvetica").fontSize(8.8).text(String(content), MARGIN + 12, top + 27, { width: CONTENT_WIDTH - 24, lineGap: 2 });
  doc.y = top + height + 10;
}

export function createPrescriptionPdf(prescription, hospital) {
  const reference = `RX-${new Date(prescription.prescriptionDate || Date.now()).getFullYear()}-${String(prescription.id).padStart(6, "0")}`;
  const doc = new PDFDocument({ size: "A4", margins: { top: 148, bottom: 68, left: MARGIN, right: MARGIN }, bufferPages: true });
  const patient = prescription.patient;
  const appointment = prescription.appointment;
  const items = prescription.items || [];

  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(21).text("PRESCRIPTION", MARGIN, 151);
  doc.fillColor(COLORS.teal).font("Helvetica-Bold").fontSize(9).text(`Prescription No: ${reference}`, MARGIN, 179);
  doc.fillColor(COLORS.muted).font("Helvetica").fontSize(8.5).text(`Date: ${dateValue(prescription.prescriptionDate)}`, PAGE_WIDTH - MARGIN - 170, 179, { width: 170, align: "right" });
  doc.strokeColor(COLORS.line).moveTo(MARGIN, 195).lineTo(PAGE_WIDTH - MARGIN, 195).stroke();
  doc.y = 210;
  infoBox(doc, [["Patient", patient?.name], ["Patient ID", patient?.id], ["Appointment date", appointment?.appointmentDate], ["Consultation type", appointment?.consultationType]]);
  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(9).text("MEDICATIONS", MARGIN, doc.y);
  doc.y += 12;
  drawTable(doc, items);
  items.filter((item) => item.instructions).forEach((item) => section(doc, `${item.medicationName} - Instructions`, item.instructions));
  if (appointment?.reason) section(doc, "Clinical context", appointment.reason);
  if (doc.y + 96 > PAGE_HEIGHT - 80) doc.addPage();
  const signatureTop = doc.y + 8;
  doc.fillColor(COLORS.ink).font("Helvetica-Bold").fontSize(9).text("PRESCRIBER", MARGIN, signatureTop);
  doc.fillColor(COLORS.muted).font("Helvetica").fontSize(8).text(`Dr. ${doctorName(prescription.doctor?.name)}`, MARGIN, signatureTop + 17);
  doc.text(`Professional Registration No.: ${textValue(prescription.doctor?.professionalRegistrationNumber, "Not provided")}`, MARGIN, signatureTop + 31);
  doc.strokeColor(COLORS.line).moveTo(PAGE_WIDTH - MARGIN - 190, signatureTop + 55).lineTo(PAGE_WIDTH - MARGIN, signatureTop + 55).stroke();
  doc.fillColor(COLORS.muted).fontSize(8).text("Signature", PAGE_WIDTH - MARGIN - 190, signatureTop + 61, { width: 190, align: "center" });

  const pages = doc.bufferedPageRange();
  for (let index = 0; index < pages.count; index += 1) {
    doc.switchToPage(pages.start + index);
    doc.y = 0;
    header(doc, prescription, hospital);
    doc.y = 0;
    footer(doc, reference, index + 1);
  }
  return { doc, reference };
}
