"use strict";
const repository = require("../repositories/role.repository");
const AppError = require("../../../utils/AppError");
const { buildPaginationMeta } = require("../../../utils/pagination");

const getRole = async (roleId) => {
  const role = await repository.findById(roleId);
  if (!role) throw new AppError("Role not found", 404, "ROLE_NOT_FOUND");
  return role;
};
const listRoles = async (filters) => {
  const result = await repository.findAll(filters);
  return { roles: result.rows, pagination: buildPaginationMeta(result) };
};
const assertNameUnique = async (roleName, excludeRoleId) => {
  if (await repository.findByName(roleName, excludeRoleId)) throw new AppError("Role name already exists", 409, "ROLE_ALREADY_EXISTS");
};
const assertMutable = (role) => {
  if (String(role.role_name).trim().toLowerCase() === "super_admin") {
    throw new AppError("The super_admin role cannot be modified", 409, "PROTECTED_ROLE");
  }
};
const createRole = async (data) => { await assertNameUnique(data.roleName); return getRole(await repository.create(data)); };
const updateRole = async (roleId, changes) => {
  const role = await getRole(roleId);
  assertMutable(role);
  if (changes.roleName !== undefined) await assertNameUnique(changes.roleName, roleId);
  await repository.update(roleId, changes);
  return getRole(roleId);
};
const deleteRole = async (roleId) => {
  const role = await getRole(roleId);
  assertMutable(role);
  if (await repository.countAdmins(roleId)) throw new AppError("Role is assigned to one or more admins", 409, "ROLE_IN_USE");
  await repository.remove(roleId);
};
module.exports = { getRole, listRoles, createRole, updateRole, deleteRole, assertMutable };
