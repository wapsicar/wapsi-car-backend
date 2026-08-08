"use strict";
const PERMISSION_ACTIONS = Object.freeze({ VIEW: "view", CREATE: "create", EDIT: "edit", DELETE: "delete", APPROVE: "approve", CREDIT: "credit", DEBIT: "debit", EXPORT: "export" });
const PERMISSION_MODULES = Object.freeze({ ADMINS: "admins", USERS: "users", VENDORS: "vendors", DRIVERS: "drivers", VEHICLES: "vehicles", VEHICLE_TYPES: "vehicle_types",
  CITIES: "cities", AIRPORTS: "airports", SERVICES: "services", BOOKINGS: "bookings", WALLETS: "wallets", COMMISSIONS: "commissions", ROLES: "roles",
  PERMISSIONS: "permissions", SETTINGS: "settings", COMPLAINTS: "complaints", REPORTS: "reports", ACTIVITY_LOGS: "activity_logs" });
const buildPermission = (moduleName, action) => {
  if (!Object.values(PERMISSION_MODULES).includes(moduleName) || !Object.values(PERMISSION_ACTIONS).includes(action)) throw new TypeError("Unknown permission module or action");
  return `${moduleName}.${action}`;
};
const STANDARD_CRUD_ACTIONS = Object.freeze([PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.EDIT, PERMISSION_ACTIONS.DELETE]);
module.exports = { PERMISSION_ACTIONS, PERMISSION_ACTION_VALUES: Object.freeze(Object.values(PERMISSION_ACTIONS)), PERMISSION_MODULES,
  PERMISSION_MODULE_VALUES: Object.freeze(Object.values(PERMISSION_MODULES)), STANDARD_CRUD_ACTIONS, buildPermission };
