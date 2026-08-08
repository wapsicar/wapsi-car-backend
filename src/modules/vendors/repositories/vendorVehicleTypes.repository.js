"use strict";
const database = require("../../../config/database");
const findAll = (vendorId) => database.query(`
  SELECT vvt.vehicle_type_id, vt.vehicle_name, vt.seating_capacity, vt.image_url, vvt.status
  FROM vendor_vehicle_types vvt INNER JOIN vehicle_types vt ON vt.id = vvt.vehicle_type_id
  WHERE vvt.vendor_id = :vendorId ORDER BY vt.sort_order ASC, vt.vehicle_name ASC
`, { vendorId });
const replace = async (connection, vendorId, ids) => {
  await connection.execute("DELETE FROM vendor_vehicle_types WHERE vendor_id = ?", [vendorId]);
  if (!ids.length) return 0;
  const [result] = await connection.execute(
    `INSERT INTO vendor_vehicle_types (vendor_id, vehicle_type_id, status, created_at, updated_at)
     VALUES ${ids.map(() => "(?, ?, 'active', NOW(), NOW())").join(", ")}`,
    ids.flatMap((id) => [vendorId, id])
  );
  return result.affectedRows;
};
module.exports = { findAll, replace };
