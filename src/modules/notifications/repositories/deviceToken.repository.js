"use strict";
const database = require("../../../config/database"); const execute = (sql, params = []) => database.getPool().execute(sql, params);
const upsert = async ({ accountType, accountId, token, platform, deviceId }) => { await execute(`INSERT INTO device_tokens
  (account_type, account_id, token, platform, device_id, is_active, last_used_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, NOW(), NOW(), NOW())
  ON DUPLICATE KEY UPDATE account_type = VALUES(account_type), account_id = VALUES(account_id), platform = VALUES(platform), device_id = VALUES(device_id), is_active = 1, last_used_at = NOW(), updated_at = NOW()`,
  [accountType, accountId, token, platform, deviceId || null]); return token; };
const findActive = async (accountType, accountId) => { const [rows] = await execute("SELECT token FROM device_tokens WHERE account_type = ? AND account_id = ? AND is_active = 1 ORDER BY last_used_at DESC", [accountType, accountId]); return rows.map((row) => row.token); };
const deactivate = async (accountType, accountId, token) => { const [result] = await execute("UPDATE device_tokens SET is_active = 0, updated_at = NOW() WHERE account_type = ? AND account_id = ? AND token = ?", [accountType, accountId, token]); return result.affectedRows > 0; };
const deactivateTokens = async (tokens) => { if (!tokens.length) return 0; const [result] = await execute(`UPDATE device_tokens SET is_active = 0, updated_at = NOW() WHERE token IN (${tokens.map(() => "?").join(",")})`, tokens); return result.affectedRows; };
module.exports = { upsert, findActive, deactivate, deactivateTokens };
