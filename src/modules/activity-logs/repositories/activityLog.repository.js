"use strict";
const database = require("../../../config/database");
const columns = "id, actor_type, actor_id, action, method, endpoint, status_code, ip_address, user_agent, request_id, metadata, created_at";
const buildWhere = ({ actor_type, actor_id, method, status_code, from, to, search }) => { const clauses = []; const params = [];
  if (actor_type) { clauses.push("actor_type = ?"); params.push(actor_type); } if (actor_id) { clauses.push("actor_id = ?"); params.push(actor_id); }
  if (method) { clauses.push("method = ?"); params.push(method); } if (status_code) { clauses.push("status_code = ?"); params.push(status_code); }
  if (from) { clauses.push("created_at >= ?"); params.push(from); } if (to) { clauses.push("created_at <= ?"); params.push(to); }
  if (search) { clauses.push("(action LIKE ? OR endpoint LIKE ? OR request_id LIKE ?)"); const value = `%${search}%`; params.push(value, value, value); }
  return { sql: clauses.length ? ` WHERE ${clauses.join(" AND ")}` : "", params }; };
const findAll = async (filters) => { const { sql, params } = buildWhere(filters); const offset = (filters.page - 1) * filters.limit; const [rows] = await database.getPool().execute(`SELECT ${columns} FROM activity_logs${sql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, [...params, filters.limit, offset]); const [counts] = await database.getPool().execute(`SELECT COUNT(*) AS total FROM activity_logs${sql}`, params); return { rows, total: Number(counts[0]?.total || 0), page: filters.page, limit: filters.limit }; };
const findById = async (id) => { const [rows] = await database.getPool().execute(`SELECT ${columns} FROM activity_logs WHERE id = ? LIMIT 1`, [id]); return rows[0] || null; };
module.exports = { findAll, findById };
