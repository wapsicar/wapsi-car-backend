"use strict";
const database = require("../../../config/database");
const columns = "id, actor_type, actor_id, action_name AS action, JSON_UNQUOTE(JSON_EXTRACT(new_values_json,'$.method')) AS method, module_name AS endpoint, CAST(JSON_UNQUOTE(JSON_EXTRACT(new_values_json,'$.status_code')) AS UNSIGNED) AS status_code, ip_address, user_agent, JSON_UNQUOTE(JSON_EXTRACT(new_values_json,'$.request_id')) AS request_id, new_values_json AS metadata, created_at";
const buildWhere = ({ actor_type, actor_id, method, status_code, from, to, search }) => { const clauses = []; const params = [];
  if (actor_type) { clauses.push("actor_type = ?"); params.push(actor_type); } if (actor_id) { clauses.push("actor_id = ?"); params.push(actor_id); }
  if (method) { clauses.push("JSON_UNQUOTE(JSON_EXTRACT(new_values_json,'$.method')) = ?"); params.push(method); } if (status_code) { clauses.push("JSON_EXTRACT(new_values_json,'$.status_code') = ?"); params.push(status_code); }
  if (from) { clauses.push("created_at >= ?"); params.push(from); } if (to) { clauses.push("created_at <= ?"); params.push(to); }
  if (search) { clauses.push("(action_name LIKE ? OR module_name LIKE ? OR JSON_UNQUOTE(JSON_EXTRACT(new_values_json,'$.request_id')) LIKE ?)"); const value = `%${search}%`; params.push(value, value, value); }
  return { sql: clauses.length ? ` WHERE ${clauses.join(" AND ")}` : "", params }; };
const findAll = async (filters) => { const { sql, params } = buildWhere(filters); const limit=Math.min(Math.max(Number(filters.limit)||20,1),100);const offset=Math.max((Number(filters.page)-1)*limit,0); const [rows] = await database.getPool().execute(`SELECT ${columns} FROM activity_logs${sql} ORDER BY created_at DESC, id DESC LIMIT ${limit} OFFSET ${offset}`, params); const [counts] = await database.getPool().execute(`SELECT COUNT(*) AS total FROM activity_logs${sql}`, params); return { rows, total: Number(counts[0]?.total || 0), page: filters.page, limit }; };
const findById = async (id) => { const [rows] = await database.getPool().execute(`SELECT ${columns} FROM activity_logs WHERE id = ? LIMIT 1`, [id]); return rows[0] || null; };
module.exports = { findAll, findById };
