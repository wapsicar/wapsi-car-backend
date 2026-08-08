"use strict";

const database = require("../../../config/database");
const columns = "id, service_key, service_name, status, created_at, updated_at";

const findPublic = async () => {
  const [rows] = await database.getPool().execute(
    `SELECT ${columns} FROM services WHERE status = 'active' ORDER BY service_name ASC`
  );
  return rows;
};
const findById = async (serviceId, { activeOnly = false } = {}) => {
  const [rows] = await database.getPool().execute(
    `SELECT ${columns} FROM services WHERE id = ?${activeOnly ? " AND status = 'active'" : ""} LIMIT 1`,
    [serviceId]
  );
  return rows[0] || null;
};
const findActiveByIds = async (serviceIds) => {
  if (serviceIds.length === 0) return [];
  const placeholders = serviceIds.map(() => "?").join(", ");
  const [rows] = await database.getPool().execute(
    `SELECT ${columns} FROM services WHERE status = 'active' AND id IN (${placeholders})`,
    serviceIds
  );
  return rows;
};
const findAll = async ({ page = 1, limit = 20, search, status }) => {
  const conditions = [];
  const params = [];
  if (search) {
    conditions.push("(service_name LIKE ? OR service_key LIKE ?)");
    params.push(`%${search}%`, `%${search}%`);
  }
  if (status) { conditions.push("status = ?"); params.push(status); }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const pool = database.getPool();
  const [rows] = await pool.execute(
    `SELECT ${columns} FROM services ${where} ORDER BY service_name ASC LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]
  );
  const [count] = await pool.execute(`SELECT COUNT(*) AS total FROM services ${where}`, params);
  return { rows, total: Number(count[0].total), page, limit };
};
const findDuplicate = async ({ serviceKey, serviceName, excludeServiceId }) => {
  const params = [serviceKey, serviceName];
  let exclusion = "";
  if (excludeServiceId) { exclusion = " AND id <> ?"; params.push(excludeServiceId); }
  const [rows] = await database.getPool().execute(
    `SELECT id, service_key, service_name FROM services
     WHERE (LOWER(service_key) = LOWER(?) OR LOWER(service_name) = LOWER(?))${exclusion} LIMIT 1`, params
  );
  return rows[0] || null;
};
const create = async ({ serviceKey, serviceName, status }) => {
  const [result] = await database.getPool().execute(
    `INSERT INTO services (service_key, service_name, status, created_at, updated_at)
     VALUES (?, ?, ?, NOW(), NOW())`, [serviceKey, serviceName, status]
  );
  return result.insertId;
};
const update = async (serviceId, changes) => {
  const mapping = { serviceKey: "service_key", serviceName: "service_name", status: "status" };
  const entries = Object.entries(changes).filter(([key, value]) => mapping[key] && value !== undefined);
  if (!entries.length) return false;
  const [result] = await database.getPool().execute(
    `UPDATE services SET ${entries.map(([key]) => `${mapping[key]} = ?`).join(", ")}, updated_at = NOW() WHERE id = ?`,
    [...entries.map(([, value]) => value), serviceId]
  );
  return result.affectedRows > 0;
};
const remove = async (serviceId) => {
  const [result] = await database.getPool().execute("DELETE FROM services WHERE id = ?", [serviceId]);
  return result.affectedRows > 0;
};

module.exports = { findPublic, findById, findActiveByIds, findAll, findDuplicate, create, update, remove };
