"use strict";

const ACCOUNT_TYPES = Object.freeze({
  ADMIN: "admin",
  VENDOR: "vendor",
  DRIVER: "driver",
  USER: "user",
  SYSTEM: "system"
});

const ADMIN_ROLES = Object.freeze({
  SUPER_ADMIN: "super_admin",
  OPERATIONS_ADMIN: "operations_admin"
});

module.exports = {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_VALUES: Object.freeze(Object.values(ACCOUNT_TYPES)),
  ADMIN_ROLES,
  ADMIN_ROLE_VALUES: Object.freeze(Object.values(ADMIN_ROLES))
};
