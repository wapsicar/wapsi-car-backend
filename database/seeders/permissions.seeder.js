"use strict";
const database = require("../../src/config/database");

const modules = ["activity_logs", "admins", "airports", "bookings", "cities", "commission_rules", "commissions", "complaints", "dashboard", "drivers", "permissions", "reports", "roles", "services", "settings", "users", "vehicle_types", "vehicles", "vendors", "wallets"];
const seedPermissions = async () => {
  for (const moduleName of modules) {
    const name = moduleName.split("_").map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
    await database.getPool().execute(
      "INSERT INTO permissions (permission_key, permission_name, module_name) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE permission_name = VALUES(permission_name), module_name = VALUES(module_name), updated_at = NOW()",
      [moduleName, name, moduleName]
    );
  }
  console.log(`Seeded ${modules.length} permission modules`);
};
module.exports = seedPermissions;
