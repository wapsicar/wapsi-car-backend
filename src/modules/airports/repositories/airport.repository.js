"use strict";

const database = require("../../../config/database");
const columns = "id, airport_name, airport_code, status, created_at, updated_at";

const findPublic = async () => {
  const [rows] = await database.getPool().execute(
    `SELECT ${columns} FROM airports WHERE status = 'active' ORDER BY airport_name ASC`
  );
  return rows;
};
const findById = async (airportId, { activeOnly = false } = {}) => {
  const [rows] = await database.getPool().execute(
    `SELECT ${columns} FROM airports WHERE id = ?${activeOnly ? " AND status = 'active'" : ""} LIMIT 1`, [airportId]
  );
  return rows[0] || null;
};
const findAll = async ({ page = 1, limit = 20, search, status }) => {
  const conditions = [];
  const params = [];
  if (search) { conditions.push("(airport_name LIKE ? OR airport_code LIKE ?)"); params.push(`%${search}%`, `%${search}%`); }
  if (status) { conditions.push("status = ?"); params.push(status); }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const pool = database.getPool();
  const [rows] = await pool.execute(
    `SELECT ${columns} FROM airports ${where} ORDER BY airport_name ASC LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]
  );
  const [count] = await pool.execute(`SELECT COUNT(*) AS total FROM airports ${where}`, params);
  return { rows, total: Number(count[0].total), page, limit };
};
const findDuplicate = async ({ airportName, airportCode, excludeAirportId }) => {
  const params = [airportName, airportCode];
  let exclusion = "";
  if (excludeAirportId) { exclusion = " AND id <> ?"; params.push(excludeAirportId); }
  const [rows] = await database.getPool().execute(
    `SELECT id FROM airports WHERE (LOWER(airport_name) = LOWER(?) OR UPPER(airport_code) = UPPER(?))${exclusion} LIMIT 1`, params
  );
  return rows[0] || null;
};
const create = async ({ airportName, airportCode, status }) => {
  const [result] = await database.getPool().execute(
    `INSERT INTO airports (airport_name, airport_code, status, created_at, updated_at)
     VALUES (?, ?, ?, NOW(), NOW())`, [airportName, airportCode, status]
  );
  return result.insertId;
};
const update = async (airportId, changes) => {
  const mapping = { airportName: "airport_name", airportCode: "airport_code", status: "status" };
  const entries = Object.entries(changes).filter(([key, value]) => mapping[key] && value !== undefined);
  if (!entries.length) return false;
  const [result] = await database.getPool().execute(
    `UPDATE airports SET ${entries.map(([key]) => `${mapping[key]} = ?`).join(", ")}, updated_at = NOW() WHERE id = ?`,
    [...entries.map(([, value]) => value), airportId]
  );
  return result.affectedRows > 0;
};
const remove = async (airportId) => {
  const [result] = await database.getPool().execute("DELETE FROM airports WHERE id = ?", [airportId]);
  return result.affectedRows > 0;
};
module.exports = { findPublic, findById, findAll, findDuplicate, create, update, remove };
