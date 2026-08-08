"use strict";
const database = require("../../../config/database");
const columns = "id, role_name, description, status, created_at, updated_at";

const findAll = async ({ page = 1, limit = 20, search, status }) => {
  const conditions = [];
  const params = [];
  if (search) { conditions.push("(role_name LIKE ? OR description LIKE ?)"); params.push(`%${search}%`, `%${search}%`); }
  if (status) { conditions.push("status = ?"); params.push(status); }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const pool = database.getPool();
  const [rows] = await pool.execute(`SELECT ${columns} FROM roles ${where} ORDER BY role_name ASC LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]);
  const [count] = await pool.execute(`SELECT COUNT(*) AS total FROM roles ${where}`, params);
  return { rows, total: Number(count[0].total), page, limit };
};
const findById = async (roleId) => {
  const [rows] = await database.getPool().execute(`SELECT ${columns} FROM roles WHERE id = ? LIMIT 1`, [roleId]);
  return rows[0] || null;
};
const findByName = async (roleName, excludeRoleId = null) => {
  const params = [roleName];
  let exclusion = "";
  if (excludeRoleId) { exclusion = " AND id <> ?"; params.push(excludeRoleId); }
  const [rows] = await database.getPool().execute(`SELECT id FROM roles WHERE LOWER(role_name) = LOWER(?)${exclusion} LIMIT 1`, params);
  return rows[0] || null;
};
const create = async ({ roleName, description, status }) => {
  const [result] = await database.getPool().execute(
    `INSERT INTO roles (role_name, description, status, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())`,
    [roleName, description || null, status]
  );
  return result.insertId;
};
const update = async (roleId, changes) => {
  const mapping = { roleName: "role_name", description: "description", status: "status" };
  const entries = Object.entries(changes).filter(([key, value]) => mapping[key] && value !== undefined);
  if (!entries.length) return false;
  const [result] = await database.getPool().execute(
    `UPDATE roles SET ${entries.map(([key]) => `${mapping[key]} = ?`).join(", ")}, updated_at = NOW() WHERE id = ?`,
    [...entries.map(([, value]) => value), roleId]
  );
  return result.affectedRows > 0;
};
const countAdmins = async (roleId) => {
  const [rows] = await database.getPool().execute("SELECT COUNT(*) AS total FROM admins WHERE role_id = ? AND deleted_at IS NULL", [roleId]);
  return Number(rows[0].total);
};
const remove = async (roleId) => {
  const [result] = await database.getPool().execute("DELETE FROM roles WHERE id = ?", [roleId]);
  return result.affectedRows > 0;
};
module.exports = { findAll, findById, findByName, create, update, countAdmins, remove };
