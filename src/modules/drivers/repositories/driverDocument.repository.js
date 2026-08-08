"use strict";
const database = require("../../../config/database");
const execute = (connection, sql, params = []) => (connection || database.getPool()).execute(sql, params);
const columns = `id, driver_id, document_type, document_number, file_url, expiry_date,
  verification_status, verified_by_admin_id, verified_at, created_at, updated_at`;
const findByDriverId = async (driverId, connection = null) => {
  const [rows] = await execute(connection, `SELECT ${columns} FROM driver_documents WHERE driver_id = ? ORDER BY document_type ASC, created_at DESC`, [driverId]);
  return rows;
};
const findById = async (documentId, connection = null) => {
  const [rows] = await execute(connection, `SELECT ${columns} FROM driver_documents WHERE id = ? LIMIT 1`, [documentId]);
  return rows[0] || null;
};
const findDuplicate = async ({ driverId, documentType, excludeDocumentId = null }, connection = null) => {
  const [rows] = await execute(connection, `SELECT id FROM driver_documents WHERE driver_id = ? AND document_type = ?${excludeDocumentId ? " AND id <> ?" : ""} LIMIT 1`,
    [driverId, documentType, ...(excludeDocumentId ? [excludeDocumentId] : [])]);
  return rows[0] || null;
};
const create = async ({ driverId, documentType, documentNumber, fileUrl, expiryDate }, connection = null) => {
  const [result] = await execute(connection, `INSERT INTO driver_documents
    (driver_id, document_type, document_number, file_url, expiry_date, verification_status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'pending', NOW(), NOW())`, [driverId, documentType, documentNumber || null, fileUrl, expiryDate || null]);
  return result.insertId;
};
const update = async (documentId, changes, connection = null) => {
  const mapping = { documentType: "document_type", documentNumber: "document_number", fileUrl: "file_url", expiryDate: "expiry_date" };
  const entries = Object.entries(changes).filter(([key, value]) => mapping[key] && value !== undefined);
  if (!entries.length) return false;
  const [result] = await execute(connection, `UPDATE driver_documents SET ${entries.map(([key]) => `${mapping[key]} = ?`).join(", ")},
    verification_status = 'pending', verified_by_admin_id = NULL, verified_at = NULL, updated_at = NOW() WHERE id = ?`,
  [...entries.map(([, value]) => value), documentId]);
  return result.affectedRows > 0;
};
const verify = async (documentId, verificationStatus, adminId, connection = null) => {
  const [result] = await execute(connection, `UPDATE driver_documents SET verification_status = ?, verified_by_admin_id = ?,
    verified_at = NOW(), updated_at = NOW() WHERE id = ?`, [verificationStatus, adminId, documentId]);
  return result.affectedRows > 0;
};
const remove = async (documentId, connection = null) => {
  const [result] = await execute(connection, "DELETE FROM driver_documents WHERE id = ?", [documentId]);
  return result.affectedRows > 0;
};
module.exports = { findByDriverId, findById, findDuplicate, create, update, verify, remove };
