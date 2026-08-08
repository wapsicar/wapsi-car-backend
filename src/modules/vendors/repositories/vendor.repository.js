"use strict";
const database = require("../../../config/database");
const columns = `v.id, v.vendor_name, v.owner_name, v.mobile, v.alternate_mobile,
  v.email, v.cnic, v.ntn, v.address, v.city_id, v.logo_url,
  v.commission_percentage, v.minimum_wallet_balance, v.status, v.approved_at,
  v.approved_by_admin_id, v.last_login_at, v.created_at, v.updated_at,
  c.city_name, c.province_name`;

const findById = async (vendorId) => {
  const [rows] = await database.getPool().execute(
    `SELECT ${columns} FROM vendors v INNER JOIN cities c ON c.id = v.city_id
     WHERE v.id = ? AND v.deleted_at IS NULL LIMIT 1`, [vendorId]
  );
  return rows[0] || null;
};
const findAll = async ({ page = 1, limit = 20, search, status, city_id: cityId }) => {
  const conditions = ["v.deleted_at IS NULL"];
  const params = [];
  if (search) { conditions.push("(v.vendor_name LIKE ? OR v.owner_name LIKE ? OR v.email LIKE ? OR v.mobile LIKE ?)"); params.push(...Array(4).fill(`%${search}%`)); }
  if (status) { conditions.push("v.status = ?"); params.push(status); }
  if (cityId) { conditions.push("v.city_id = ?"); params.push(cityId); }
  const where = `WHERE ${conditions.join(" AND ")}`;
  const pool = database.getPool();
  const [rows] = await pool.execute(`SELECT ${columns} FROM vendors v INNER JOIN cities c ON c.id = v.city_id ${where} ORDER BY v.created_at DESC LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]);
  const [count] = await pool.execute(`SELECT COUNT(*) AS total FROM vendors v ${where}`, params);
  return { rows, total: Number(count[0].total), page, limit };
};
const findDuplicate = async ({ email, mobile, cnic, excludeVendorId }) => {
  const exclusion = excludeVendorId ? " AND id <> ?" : "";
  const [rows] = await database.getPool().execute(
    `SELECT id FROM vendors WHERE deleted_at IS NULL
     AND (LOWER(email) = LOWER(?) OR mobile = ? OR cnic = ?)${exclusion} LIMIT 1`,
    [email, mobile, cnic, ...(excludeVendorId ? [excludeVendorId] : [])]
  );
  return rows[0] || null;
};
const create = async (connection, data) => {
  const [result] = await connection.execute(
    `INSERT INTO vendors (vendor_name, owner_name, mobile, alternate_mobile, email,
      password_hash, cnic, ntn, address, city_id, logo_url, commission_percentage,
      minimum_wallet_balance, status, approved_at, approved_by_admin_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
    [data.vendorName, data.ownerName, data.mobile, data.alternateMobile || null, data.email,
      data.passwordHash, data.cnic, data.ntn || null, data.address, data.cityId,
      data.logoUrl || null, data.commissionPercentage, data.minimumWalletBalance,
      data.status, data.status === "active" ? new Date() : null,
      data.status === "active" ? data.actorAdminId : null]
  );
  return result.insertId;
};
const createWallet = (connection, vendorId) => connection.execute(
  `INSERT INTO vendor_wallets (vendor_id, balance, total_credit, total_debit, status, created_at, updated_at)
   VALUES (?, 0, 0, 0, 'active', NOW(), NOW())`, [vendorId]
);
const update = async (vendorId, changes) => {
  const mapping = { vendorName: "vendor_name", ownerName: "owner_name", mobile: "mobile", alternateMobile: "alternate_mobile", email: "email", cnic: "cnic", ntn: "ntn", address: "address", cityId: "city_id", logoUrl: "logo_url", commissionPercentage: "commission_percentage", minimumWalletBalance: "minimum_wallet_balance", status: "status" };
  const entries = Object.entries(changes).filter(([key, value]) => mapping[key] && value !== undefined);
  if (!entries.length) return false;
  const [result] = await database.getPool().execute(
    `UPDATE vendors SET ${entries.map(([key]) => `${mapping[key]} = ?`).join(", ")}, updated_at = NOW() WHERE id = ? AND deleted_at IS NULL`,
    [...entries.map(([, value]) => value), vendorId]
  );
  return result.affectedRows > 0;
};
const approve = async (vendorId, adminId) => {
  const [result] = await database.getPool().execute(
    "UPDATE vendors SET status = 'active', approved_at = NOW(), approved_by_admin_id = ?, updated_at = NOW() WHERE id = ? AND deleted_at IS NULL", [adminId, vendorId]
  );
  return result.affectedRows > 0;
};
const softDelete = async (vendorId) => {
  const [result] = await database.getPool().execute("UPDATE vendors SET status = 'inactive', deleted_at = NOW(), updated_at = NOW() WHERE id = ? AND deleted_at IS NULL", [vendorId]);
  return result.affectedRows > 0;
};
const updatePasswordHash = async (vendorId, passwordHash) => {
  const [result] = await database.getPool().execute(
    "UPDATE vendors SET password_hash = ?, updated_at = NOW() WHERE id = ? AND deleted_at IS NULL",
    [passwordHash, vendorId]
  );
  return result.affectedRows > 0;
};
module.exports = { findById, findAll, findDuplicate, create, createWallet, update, approve, softDelete, updatePasswordHash };
