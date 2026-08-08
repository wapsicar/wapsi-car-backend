"use strict";
const ExcelJS = require("exceljs");
const PDFDocument = require("pdfkit");
const normalize = (value) => value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : value;
const generateXlsx = async (rows, title) => {
  const workbook = new ExcelJS.Workbook(); workbook.creator = "Wapsi Car"; const sheet = workbook.addWorksheet(title.slice(0, 31));
  const keys = [...new Set(rows.flatMap(Object.keys))]; sheet.columns = keys.map((key) => ({ header: key, key, width: Math.min(Math.max(key.length + 2, 14), 40) }));
  rows.forEach((row) => sheet.addRow(Object.fromEntries(keys.map((key) => [key, normalize(row[key])])))); sheet.getRow(1).font = { bold: true }; sheet.views = [{ state: "frozen", ySplit: 1 }];
  return Buffer.from(await workbook.xlsx.writeBuffer());
};
const generatePdf = (rows, title) => new Promise((resolve, reject) => {
  const doc = new PDFDocument({ margin: 36, size: "A4" }); const chunks = []; doc.on("data", (chunk) => chunks.push(chunk)); doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject);
  doc.fontSize(18).text(title); doc.moveDown(); rows.forEach((row, index) => { const text = Object.entries(row).map(([key, value]) => `${key}: ${normalize(value)}`).join(" | "); doc.fontSize(10).text(`${index + 1}. ${text}`, { width: 520 }); doc.moveDown(0.4); }); doc.end();
});
const generate = async ({ rows, format, title }) => { const buffer = format === "pdf" ? await generatePdf(rows, title) : await generateXlsx(rows, title); return { buffer, mimeType: format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", extension: format === "pdf" ? "pdf" : "xlsx" }; };
module.exports = { generate };
