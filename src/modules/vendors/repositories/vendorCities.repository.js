"use strict";
const database = require("../../../config/database");
const findAll = (vendorId) => database.query(`
  SELECT vsc.city_id, c.city_name, c.province_name, vsc.status
  FROM vendor_service_cities vsc INNER JOIN cities c ON c.id = vsc.city_id
  WHERE vsc.vendor_id = :vendorId ORDER BY c.city_name ASC
`, { vendorId });
const replace = async (connection, vendorId, ids) => {
  await connection.execute("DELETE FROM vendor_service_cities WHERE vendor_id = ?", [vendorId]);
  if (!ids.length) return 0;
  const [result] = await connection.execute(
    `INSERT INTO vendor_service_cities (vendor_id, city_id, status, created_at, updated_at)
     VALUES ${ids.map(() => "(?, ?, 'active', NOW(), NOW())").join(", ")}`,
    ids.flatMap((id) => [vendorId, id])
  );
  return result.affectedRows;
};
module.exports = { findAll, replace };
