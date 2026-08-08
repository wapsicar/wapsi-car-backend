"use strict";
const database = require("../../../config/database");
const columns = "id, setting_key, setting_value, setting_type, description, is_public, created_at, updated_at";
const findPublic = async () => { const [rows] = await database.getPool().execute(`SELECT ${columns} FROM settings WHERE is_public = 1 ORDER BY setting_key ASC`); return rows; };
const findAll = async () => { const [rows] = await database.getPool().execute(`SELECT ${columns} FROM settings ORDER BY setting_key ASC`); return rows; };
const findByKey = async (key) => { const [rows] = await database.getPool().execute(`SELECT ${columns} FROM settings WHERE setting_key = ? LIMIT 1`, [key]); return rows[0] || null; };
const create = async ({ key, value, type, description, isPublic }) => { const [result] = await database.getPool().execute(`INSERT INTO settings
  (setting_key, setting_value, setting_type, description, is_public, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NOW(), NOW())`, [key, value, type, description || null, isPublic ? 1 : 0]); return result.insertId; };
const update = async (key, { value, type, description, isPublic }) => { const [result] = await database.getPool().execute(`UPDATE settings SET setting_value = ?, setting_type = ?, description = ?, is_public = ?, updated_at = NOW() WHERE setting_key = ?`, [value, type, description || null, isPublic ? 1 : 0, key]); return result.affectedRows > 0; };
const remove = async (key) => { const [result] = await database.getPool().execute("DELETE FROM settings WHERE setting_key = ?", [key]); return result.affectedRows > 0; };
module.exports = { findPublic, findAll, findByKey, create, update, remove };
