"use strict";
const repository = require("../repositories/permission.repository");

const listPermissions = async () => {
  const permissions = await repository.findAll();
  const modules = permissions.reduce((result, permission) => {
    const moduleName = permission.module_name || permission.permission_key;
    const existing = result.find((item) => item.module_name === moduleName);
    if (existing) existing.permissions.push(permission);
    else result.push({ module_name: moduleName, permissions: [permission] });
    return result;
  }, []);
  return { permissions, modules };
};
module.exports = { listPermissions };
