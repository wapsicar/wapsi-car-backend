"use strict";
const database = require("../../../config/database"); const execute = (sql, params = []) => database.getPool().execute(sql, params);
const columns = "id, recipient_type, recipient_id, notification_type, title, message, data, deduplication_key, is_read, read_at, created_at, updated_at";
const create = async ({ recipientType, recipientId, type, title, message, data, deduplicationKey = null }) => { const [result] = await execute(`INSERT INTO notifications
  (recipient_type, recipient_id, notification_type, title, message, data, deduplication_key, is_read, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NOW(), NOW())
  ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
  [recipientType, recipientId, type, title, message, data ? JSON.stringify(data) : null, deduplicationKey]); return result.insertId; };
const findById = async (id) => { const [rows] = await execute(`SELECT ${columns} FROM notifications WHERE id = ? LIMIT 1`, [id]); return rows[0] || null; };
const list = async ({ recipientType, recipientId, unreadOnly, limit, offset }) => { const [rows] = await execute(`SELECT ${columns} FROM notifications WHERE recipient_type = ? AND recipient_id = ?${unreadOnly ? " AND is_read = 0" : ""} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, [recipientType, recipientId, limit, offset]); return rows; };
const count = async ({ recipientType, recipientId, unreadOnly }) => { const [rows] = await execute(`SELECT COUNT(*) AS total FROM notifications WHERE recipient_type = ? AND recipient_id = ?${unreadOnly ? " AND is_read = 0" : ""}`, [recipientType, recipientId]); return Number(rows[0]?.total || 0); };
const markRead = async (id, recipientType, recipientId) => { const [result] = await execute("UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, NOW()), updated_at = NOW() WHERE id = ? AND recipient_type = ? AND recipient_id = ?", [id, recipientType, recipientId]); return result.affectedRows > 0; };
const markAllRead = async (recipientType, recipientId) => { const [result] = await execute("UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, NOW()), updated_at = NOW() WHERE recipient_type = ? AND recipient_id = ? AND is_read = 0", [recipientType, recipientId]); return result.affectedRows; };
const remove = async (id, recipientType, recipientId) => { const [result] = await execute("DELETE FROM notifications WHERE id = ? AND recipient_type = ? AND recipient_id = ?", [id, recipientType, recipientId]); return result.affectedRows > 0; };
module.exports = { create, findById, list, count, markRead, markAllRead, remove };
