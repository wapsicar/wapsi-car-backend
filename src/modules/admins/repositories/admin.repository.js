"use strict";
const database = require("../../../config/database");
const columns = `a.id, a.name, a.email, a.mobile, a.role_id, a.status,
  a.last_login_at, a.created_at, a.updated_at, r.role_name, r.status AS role_status`;

const findAll = async ({ page = 1, limit = 20, search, status, role_id: roleId }) => {
  const conditions = ["a.deleted_at IS NULL"];
  const params = [];
  if (search) { conditions.push("(a.name LIKE ? OR a.email LIKE ? OR a.mobile LIKE ?)"); params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  if (status) { conditions.push("a.status = ?"); params.push(status); }
  if (roleId) { conditions.push("a.role_id = ?"); params.push(roleId); }
  const where = `WHERE ${conditions.join(" AND ")}`;
  const pool = database.getPool();
  const [rows] = await pool.execute(
    `SELECT ${columns} FROM admins a INNER JOIN roles r ON r.id = a.role_id
     ${where} ORDER BY a.created_at DESC LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]
  );
  const [count] = await pool.execute(`SELECT COUNT(*) AS total FROM admins a ${where}`, params);
  return { rows, total: Number(count[0].total), page, limit };
};
const findById = async (adminId) => {
  const [rows] = await database.getPool().execute(
    `SELECT ${columns} FROM admins a INNER JOIN roles r ON r.id = a.role_id
     WHERE a.id = ? AND a.deleted_at IS NULL LIMIT 1`, [adminId]
  );
  return rows[0] || null;
};
const findDuplicate = async ({ email, mobile, excludeAdminId }) => {
  const params = [email, mobile];
  let exclusion = "";
  if (excludeAdminId) { exclusion = " AND id <> ?"; params.push(excludeAdminId); }
  const [rows] = await database.getPool().execute(
    `SELECT id, email, mobile FROM admins WHERE deleted_at IS NULL
     AND (LOWER(email) = LOWER(?) OR mobile = ?)${exclusion} LIMIT 1`, params
  );
  return rows[0] || null;
};
const create = async ({ name, email, mobile, passwordHash, roleId, status }) => {
  const [result] = await database.getPool().execute(
    `INSERT INTO admins (name, email, mobile, password_hash, role_id, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())`, [name, email, mobile, passwordHash, roleId, status]
  );
  return result.insertId;
};
const update = async (adminId, changes) => {
  const mapping = { name: "name", email: "email", mobile: "mobile", roleId: "role_id", status: "status" };
  const entries = Object.entries(changes).filter(([key, value]) => mapping[key] && value !== undefined);
  if (!entries.length) return false;
  const [result] = await database.getPool().execute(
    `UPDATE admins SET ${entries.map(([key]) => `${mapping[key]} = ?`).join(", ")}, updated_at = NOW()
     WHERE id = ? AND deleted_at IS NULL`, [...entries.map(([, value]) => value), adminId]
  );
  return result.affectedRows > 0;
};
const softDelete = async (adminId) => {
  const [result] = await database.getPool().execute(
    "UPDATE admins SET status = 'inactive', deleted_at = NOW(), updated_at = NOW() WHERE id = ? AND deleted_at IS NULL", [adminId]
  );
  return result.affectedRows > 0;
};
const updatePasswordHash = async (adminId, passwordHash) => {
  const [result] = await database.getPool().execute(
    "UPDATE admins SET password_hash = ?, updated_at = NOW() WHERE id = ? AND deleted_at IS NULL",
    [passwordHash, adminId]
  );
  return result.affectedRows > 0;
};
module.exports = { findAll, findById, findDuplicate, create, update, softDelete, updatePasswordHash };
