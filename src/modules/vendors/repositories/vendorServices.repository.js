"use strict";
const database = require("../../../config/database");
const findAll = (vendorId) => database.query(`
  SELECT vs.service_id, s.service_key, s.service_name, vs.status
  FROM vendor_services vs INNER JOIN services s ON s.id = vs.service_id
  WHERE vs.vendor_id = :vendorId ORDER BY s.service_name ASC
`, { vendorId });
const replace = async (connection, vendorId, ids) => {
  await connection.execute("DELETE FROM vendor_services WHERE vendor_id = ?", [vendorId]);
  if (!ids.length) return 0;
  const [result] = await connection.execute(
    `INSERT INTO vendor_services (vendor_id, service_id, status, created_at, updated_at)
     VALUES ${ids.map(() => "(?, ?, 'active', NOW(), NOW())").join(", ")}`,
    ids.flatMap((id) => [vendorId, id])
  );
  return result.affectedRows;
};
module.exports = { findAll, replace };
