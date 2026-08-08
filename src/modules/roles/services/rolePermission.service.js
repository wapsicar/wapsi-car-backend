"use strict";
const roleService = require("./role.service");
const repository = require("../repositories/rolePermission.repository");
const permissionRepository = require("../../permissions/repositories/permission.repository");
const { runInTransaction } = require("../../../services/transaction.service");
const AppError = require("../../../utils/AppError");

const getRolePermissions = async (roleId) => {
  const role = await roleService.getRole(roleId);
  return { role, permissions: await repository.findByRoleId(roleId) };
};
const replaceRolePermissions = async (roleId, assignments) => {
  const role = await roleService.getRole(roleId);
  roleService.assertMutable(role);
  const ids = [...new Set(assignments.map((item) => item.permission_id))];
  if (ids.length !== assignments.length) throw new AppError("Each permission may be assigned only once", 422, "DUPLICATE_PERMISSION_ASSIGNMENT");

  await runInTransaction(async (connection) => {
    const existing = await permissionRepository.findByIds(ids, connection);
    if (existing.length !== ids.length) throw new AppError("One or more permissions do not exist", 422, "INVALID_PERMISSION_ID");
    await repository.replaceForRole(connection, roleId, assignments);
  }, { retries: 2 });
  return getRolePermissions(roleId);
};
module.exports = { getRolePermissions, replaceRolePermissions };
