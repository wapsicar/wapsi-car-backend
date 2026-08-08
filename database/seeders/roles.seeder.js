"use strict";
const database = require("../../src/config/database");

const seedRoles = async () => database.transaction(async (connection) => {
  await connection.execute(
    "INSERT INTO roles (role_name, description, status) VALUES ('super_admin', 'Full platform administration access', 'active') ON DUPLICATE KEY UPDATE description = VALUES(description), status = 'active', updated_at = NOW()"
  );
  const [roles] = await connection.execute("SELECT id FROM roles WHERE role_name = 'super_admin' LIMIT 1");
  await connection.execute(
    `INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete, can_approve)
     SELECT ?, id, 1, 1, 1, 1, 1 FROM permissions
     ON DUPLICATE KEY UPDATE can_view = 1, can_create = 1, can_edit = 1, can_delete = 1, can_approve = 1, updated_at = NOW()`,
    [roles[0].id]
  );
  console.log("Seeded super admin role and permissions");
});
module.exports = seedRoles;
