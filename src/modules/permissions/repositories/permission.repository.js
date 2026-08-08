"use strict";
const database = require("../../../config/database");

const findAll = async () => database.query(`
  SELECT id, permission_key, module_name
  FROM permissions
  ORDER BY module_name ASC, permission_key ASC
`);

const findByIds = async (permissionIds, connection = null) => {
  if (!permissionIds.length) return [];
  const placeholders = permissionIds.map(() => "?").join(", ");
  const executor = connection || database.getPool();
  const [rows] = await executor.execute(
    `SELECT id, permission_key, module_name FROM permissions WHERE id IN (${placeholders})`, permissionIds
  );
  return rows;
};

module.exports = { findAll, findByIds };
