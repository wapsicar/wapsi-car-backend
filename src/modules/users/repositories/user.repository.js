"use strict";
const database = require("../../../config/database");
const columns = `id, full_name, mobile, email, profile_image_url, mobile_verified_at,
  status, last_login_at, created_at, updated_at`;

const findById = async (userId) => {
  const [rows] = await database.getPool().execute(`SELECT ${columns} FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1`, [userId]);
  return rows[0] || null;
};
const findAll = async ({ page = 1, limit = 20, search, status }) => {
  const conditions = ["deleted_at IS NULL"];
  const params = [];
  if (search) { conditions.push("(full_name LIKE ? OR mobile LIKE ? OR email LIKE ?)"); params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  if (status) { conditions.push("status = ?"); params.push(status); }
  const where = `WHERE ${conditions.join(" AND ")}`;
  const pool = database.getPool();
  const [rows] = await pool.execute(`SELECT ${columns} FROM users ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]);
  const [count] = await pool.execute(`SELECT COUNT(*) AS total FROM users ${where}`, params);
  return { rows, total: Number(count[0].total), page, limit };
};
const findDuplicate = async ({ mobile, email, excludeUserId }) => {
  const exclusion = excludeUserId ? " AND id <> ?" : "";
  const [rows] = await database.getPool().execute(
    `SELECT id FROM users WHERE deleted_at IS NULL
     AND (mobile = ? OR (? IS NOT NULL AND LOWER(email) = LOWER(?)))${exclusion} LIMIT 1`,
    [mobile, email || null, email || null, ...(excludeUserId ? [excludeUserId] : [])]
  );
  return rows[0] || null;
};
const update = async (userId, changes) => {
  const mapping = { fullName: "full_name", mobile: "mobile", email: "email", profileImageUrl: "profile_image_url", status: "status" };
  const entries = Object.entries(changes).filter(([key, value]) => mapping[key] && value !== undefined);
  if (!entries.length) return false;
  const resetMobileVerification = entries.some(([key]) => key === "mobile")
    ? ", mobile_verified_at = NULL"
    : "";
  const [result] = await database.getPool().execute(
    `UPDATE users SET ${entries.map(([key]) => `${mapping[key]} = ?`).join(", ")}${resetMobileVerification}, updated_at = NOW() WHERE id = ? AND deleted_at IS NULL`,
    [...entries.map(([, value]) => value), userId]
  );
  return result.affectedRows > 0;
};
const softDelete = async (userId) => {
  const [result] = await database.getPool().execute(
    "UPDATE users SET status = 'inactive', deleted_at = NOW(), updated_at = NOW() WHERE id = ? AND deleted_at IS NULL", [userId]
  );
  return result.affectedRows > 0;
};
module.exports = { findById, findAll, findDuplicate, update, softDelete };
