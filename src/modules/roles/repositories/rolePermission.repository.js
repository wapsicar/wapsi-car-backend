"use strict";
const database = require("../../../config/database");

const findByRoleId = async (roleId) => database.query(`
  SELECT rp.permission_id, p.permission_key, p.module_name,
    rp.can_view, rp.can_create, rp.can_edit, rp.can_delete, rp.can_approve
  FROM role_permissions rp
  INNER JOIN permissions p ON p.id = rp.permission_id
  WHERE rp.role_id = :roleId
  ORDER BY p.module_name ASC, p.permission_key ASC
`, { roleId });

const replaceForRole = async (connection, roleId, assignments) => {
  await connection.execute("DELETE FROM role_permissions WHERE role_id = ?", [roleId]);
  if (!assignments.length) return 0;
  const placeholders = assignments.map(() => "(?, ?, ?, ?, ?, ?, ?, NOW(), NOW())").join(", ");
  const values = assignments.flatMap((item) => [
    roleId, item.permission_id, item.can_view, item.can_create,
    item.can_edit, item.can_delete, item.can_approve
  ]);
  const [result] = await connection.execute(
    `INSERT INTO role_permissions
      (role_id, permission_id, can_view, can_create, can_edit, can_delete, can_approve, created_at, updated_at)
     VALUES ${placeholders}`,
    values
  );
  return result.affectedRows;
};
module.exports = { findByRoleId, replaceForRole };
