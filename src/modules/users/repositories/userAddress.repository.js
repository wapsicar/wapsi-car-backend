"use strict";
const database = require("../../../config/database");
const select = `SELECT ua.id, ua.user_id, ua.address_label, ua.address, ua.city_id,
  ua.latitude, ua.longitude, ua.is_default, ua.created_at, ua.updated_at,
  c.city_name, c.province_name
  FROM user_addresses ua LEFT JOIN cities c ON c.id = ua.city_id`;

const findAll = async (userId) => database.query(`${select} WHERE ua.user_id = :userId ORDER BY ua.is_default DESC, ua.created_at DESC`, { userId });
const findById = async (userId, addressId) => {
  const rows = await database.query(`${select} WHERE ua.user_id = :userId AND ua.id = :addressId LIMIT 1`, { userId, addressId });
  return rows[0] || null;
};
const clearDefault = (connection, userId) => connection.execute("UPDATE user_addresses SET is_default = 0, updated_at = NOW() WHERE user_id = ? AND is_default = 1", [userId]);
const create = async (connection, userId, data) => {
  const [result] = await connection.execute(
    `INSERT INTO user_addresses (user_id, address_label, address, city_id, latitude, longitude, is_default, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
    [userId, data.addressLabel, data.address, data.cityId || null, data.latitude, data.longitude, data.isDefault]
  );
  return result.insertId;
};
const update = async (connection, userId, addressId, changes) => {
  const mapping = { addressLabel: "address_label", address: "address", cityId: "city_id", latitude: "latitude", longitude: "longitude", isDefault: "is_default" };
  const entries = Object.entries(changes).filter(([key, value]) => mapping[key] && value !== undefined);
  if (!entries.length) return false;
  const [result] = await connection.execute(
    `UPDATE user_addresses SET ${entries.map(([key]) => `${mapping[key]} = ?`).join(", ")}, updated_at = NOW() WHERE id = ? AND user_id = ?`,
    [...entries.map(([, value]) => value), addressId, userId]
  );
  return result.affectedRows > 0;
};
const remove = async (connection, userId, addressId) => {
  const [result] = await connection.execute("DELETE FROM user_addresses WHERE id = ? AND user_id = ?", [addressId, userId]);
  return result.affectedRows > 0;
};
const setFallbackDefault = (connection, userId) => connection.execute(
  `UPDATE user_addresses SET is_default = 1, updated_at = NOW()
   WHERE id = (SELECT id FROM (SELECT id FROM user_addresses WHERE user_id = ? ORDER BY created_at DESC LIMIT 1) candidate)`,
  [userId]
);
const count = async (userId) => {
  const [rows] = await database.getPool().execute("SELECT COUNT(*) AS total FROM user_addresses WHERE user_id = ?", [userId]);
  return Number(rows[0].total);
};
const lockAndCount = async (connection, userId) => {
  const [rows] = await connection.execute(
    "SELECT id FROM user_addresses WHERE user_id = ? FOR UPDATE",
    [userId]
  );
  return rows.length;
};
module.exports = { findAll, findById, clearDefault, create, update, remove, count, lockAndCount, setFallbackDefault };
