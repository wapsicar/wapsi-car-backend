"use strict";

const database = require("../../../config/database");

const columns = `id, vehicle_name, seating_capacity, image_url,
  sort_order, status, created_at, updated_at`;

const findPublic = async () => {
  const [rows] = await database.getPool().execute(
    `SELECT ${columns} FROM vehicle_types
     WHERE status = 'active'
     ORDER BY sort_order ASC, vehicle_name ASC`
  );
  return rows;
};

const findById = async (vehicleTypeId, { activeOnly = false } = {}) => {
  const [rows] = await database.getPool().execute(
    `SELECT ${columns} FROM vehicle_types WHERE id = ?${activeOnly ? " AND status = 'active'" : ""} LIMIT 1`,
    [vehicleTypeId]
  );
  return rows[0] || null;
};

const findActiveByIds = async (vehicleTypeIds) => {
  if (vehicleTypeIds.length === 0) return [];
  const placeholders = vehicleTypeIds.map(() => "?").join(", ");
  const [rows] = await database.getPool().execute(
    `SELECT ${columns} FROM vehicle_types WHERE status = 'active' AND id IN (${placeholders})`,
    vehicleTypeIds
  );
  return rows;
};

const findAll = async ({ page = 1, limit = 20, search, status }) => {
  const offset = (page - 1) * limit;
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push("vehicle_name LIKE ?");
    params.push(`%${search}%`);
  }
  if (status) {
    conditions.push("status = ?");
    params.push(status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const pool = database.getPool();
  const [rows] = await pool.execute(
    `SELECT ${columns} FROM vehicle_types ${where}
     ORDER BY sort_order ASC, vehicle_name ASC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM vehicle_types ${where}`,
    params
  );
  return { rows, total: Number(countRows[0].total), page, limit };
};

const findDuplicate = async (vehicleName, excludeVehicleTypeId) => {
  const params = [vehicleName];
  let exclusion = "";
  if (excludeVehicleTypeId) {
    exclusion = " AND id <> ?";
    params.push(excludeVehicleTypeId);
  }
  const [rows] = await database.getPool().execute(
    `SELECT id FROM vehicle_types WHERE LOWER(vehicle_name) = LOWER(?)${exclusion} LIMIT 1`,
    params
  );
  return rows[0] || null;
};

const create = async ({ vehicleName, seatingCapacity, imageUrl, sortOrder, status }) => {
  const [result] = await database.getPool().execute(
    `INSERT INTO vehicle_types
      (vehicle_name, seating_capacity, image_url, sort_order, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
    [vehicleName, seatingCapacity, imageUrl || null, sortOrder, status]
  );
  return result.insertId;
};

const update = async (vehicleTypeId, changes) => {
  const mapping = {
    vehicleName: "vehicle_name",
    seatingCapacity: "seating_capacity",
    imageUrl: "image_url",
    sortOrder: "sort_order",
    status: "status"
  };
  const entries = Object.entries(changes).filter(
    ([key, value]) => mapping[key] && value !== undefined
  );
  if (!entries.length) return false;
  const assignments = entries.map(([key]) => `${mapping[key]} = ?`);
  const values = entries.map(([, value]) => value);
  const [result] = await database.getPool().execute(
    `UPDATE vehicle_types SET ${assignments.join(", ")}, updated_at = NOW() WHERE id = ?`,
    [...values, vehicleTypeId]
  );
  return result.affectedRows > 0;
};

const remove = async (vehicleTypeId) => {
  const [result] = await database.getPool().execute(
    "DELETE FROM vehicle_types WHERE id = ?",
    [vehicleTypeId]
  );
  return result.affectedRows > 0;
};

module.exports = { findPublic, findById, findActiveByIds, findAll, findDuplicate, create, update, remove };
