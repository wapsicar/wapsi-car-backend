"use strict";

const database = require("../../../config/database");
const { normalizePagination } = require("../../../utils/pagination");

const CITY_COLUMNS = `
  id,
  city_name,
  province_name,
  status,
  created_at,
  updated_at
`;

const execute = (connection, sql, params = []) => (
  connection || database.getPool()
).execute(sql, params);

const findPublic = async () => {
  const [rows] = await execute(null, `
    SELECT ${CITY_COLUMNS}
    FROM cities
    WHERE status = 'active'
    ORDER BY city_name ASC, id ASC
  `);

  return rows;
};

const findById = async (cityId, { activeOnly = false, connection = null } = {}) => {
  const [rows] = await execute(connection, `
    SELECT ${CITY_COLUMNS}
    FROM cities
    WHERE id = ?
      ${activeOnly ? "AND status = 'active'" : ""}
    LIMIT 1
  `, [cityId]);

  return rows[0] || null;
};

const findActiveByIds = async (cityIds, connection = null) => {
  if (cityIds.length === 0) return [];
  const placeholders = cityIds.map(() => "?").join(", ");
  const [rows] = await execute(connection, `
    SELECT ${CITY_COLUMNS}
    FROM cities
    WHERE status = 'active' AND id IN (${placeholders})
  `, cityIds);
  return rows;
};

const findAll = async ({ page = 1, limit = 20, search, status } = {}) => {
  const pagination = normalizePagination({ page, limit });
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push("status = ?");
    params.push(status);
  }

  if (search) {
    conditions.push("INSTR(LOWER(CONCAT(city_name, ' ', province_name)), ?) > 0");
    params.push(String(search).toLowerCase());
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const [[rows], [countRows]] = await Promise.all([
    execute(null, `
      SELECT ${CITY_COLUMNS}
      FROM cities
      ${where}
      ORDER BY city_name ASC, id ASC
      LIMIT ? OFFSET ?
    `, [...params, pagination.limit, pagination.offset]),
    execute(null, `
      SELECT COUNT(*) AS total
      FROM cities
      ${where}
    `, params)
  ]);

  return {
    rows,
    total: Number(countRows[0]?.total || 0),
    page: pagination.page,
    limit: pagination.limit
  };
};

const findDuplicate = async (
  { cityName, provinceName, excludeCityId = null },
  connection = null
) => {
  const params = [cityName, provinceName];
  let exclusion = "";

  if (excludeCityId) {
    exclusion = "AND id <> ?";
    params.push(excludeCityId);
  }

  const [rows] = await execute(connection, `
    SELECT id
    FROM cities
    WHERE LOWER(city_name) = LOWER(?)
      AND LOWER(province_name) = LOWER(?)
      ${exclusion}
    LIMIT 1
  `, params);

  return rows[0] || null;
};

const create = async ({ cityName, provinceName, status }, connection = null) => {
  const [result] = await execute(connection, `
    INSERT INTO cities (
      city_name,
      province_name,
      status,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, NOW(), NOW())
  `, [cityName, provinceName, status]);

  return result.insertId;
};

const update = async (cityId, changes, connection = null) => {
  const assignments = [];
  const params = [];
  const columns = {
    cityName: "city_name",
    provinceName: "province_name",
    status: "status"
  };

  for (const [field, column] of Object.entries(columns)) {
    if (changes[field] !== undefined) {
      assignments.push(`${column} = ?`);
      params.push(changes[field]);
    }
  }

  if (assignments.length === 0) {
    return false;
  }

  const [result] = await execute(connection, `
    UPDATE cities
    SET ${assignments.join(", ")}, updated_at = NOW()
    WHERE id = ?
  `, [...params, cityId]);

  return result.affectedRows > 0;
};

const remove = async (cityId, connection = null) => {
  const [result] = await execute(connection, "DELETE FROM cities WHERE id = ?", [cityId]);
  return result.affectedRows > 0;
};

module.exports = {
  findPublic,
  findById,
  findActiveByIds,
  findAll,
  findDuplicate,
  create,
  update,
  remove
};
