"use strict";
const repository = require("../repositories/admin.repository");
const roleService = require("../../roles/services/role.service");
const { hashPassword, validatePasswordStrength } = require("../../../services/password.service");
const { logoutAllDevices } = require("../../../services/refreshToken.service");
const { buildPaginationMeta } = require("../../../utils/pagination");
const AppError = require("../../../utils/AppError");

const getAdmin = async (adminId) => {
  const admin = await repository.findById(adminId);
  if (!admin) throw new AppError("Admin not found", 404, "ADMIN_NOT_FOUND");
  return admin;
};
const listAdmins = async (filters) => {
  const result = await repository.findAll(filters);
  return { admins: result.rows, pagination: buildPaginationMeta(result) };
};
const assertUnique = async ({ email, mobile, excludeAdminId }) => {
  if (await repository.findDuplicate({ email, mobile, excludeAdminId })) {
    throw new AppError("Email or mobile number already belongs to an admin", 409, "ADMIN_ALREADY_EXISTS");
  }
};
const assertAssignableRole = async (roleId, actorRole) => {
  const role = await roleService.getRole(roleId);
  if (role.status !== "active") throw new AppError("Assigned role is not active", 422, "ROLE_NOT_ACTIVE");
  if (String(role.role_name).toLowerCase() === "super_admin" && String(actorRole).toLowerCase() !== "super_admin") {
    throw new AppError("Only a super admin may assign the super_admin role", 403, "SUPER_ADMIN_REQUIRED");
  }
  return role;
};
const createAdmin = async (data, actorRole) => {
  await assertAssignableRole(data.roleId, actorRole);
  await assertUnique(data);
  validatePasswordStrength(data.password);
  const passwordHash = await hashPassword(data.password);
  const adminData = { ...data };
  delete adminData.password;
  const adminId = await repository.create({ ...adminData, passwordHash });
  return getAdmin(adminId);
};
const updateAdmin = async (adminId, changes, actor) => {
  const current = await getAdmin(adminId);
  const isSelf = Number(actor.id) === Number(adminId);
  if (String(current.role_name).toLowerCase() === "super_admin" &&
      String(actor.role).toLowerCase() !== "super_admin") {
    throw new AppError("Only a super admin may modify a super admin account", 403, "SUPER_ADMIN_REQUIRED");
  }
  if (isSelf && (changes.roleId !== undefined || (changes.status !== undefined && changes.status !== "active"))) {
    throw new AppError("You cannot change your own role or deactivate your account", 409, "SELF_MANAGEMENT_NOT_ALLOWED");
  }
  if (changes.roleId !== undefined) await assertAssignableRole(changes.roleId, actor.role);
  if (changes.email !== undefined || changes.mobile !== undefined) {
    await assertUnique({ email: changes.email ?? current.email, mobile: changes.mobile ?? current.mobile, excludeAdminId: adminId });
  }
  await repository.update(adminId, changes);
  if ((changes.roleId !== undefined && changes.roleId !== current.role_id) ||
      (changes.status !== undefined && changes.status !== current.status)) {
    await logoutAllDevices({ userType: "admin", userId: adminId });
  }
  return getAdmin(adminId);
};
const deleteAdmin = async (adminId, actor) => {
  const current = await getAdmin(adminId);
  if (Number(actor.id) === Number(adminId)) throw new AppError("You cannot delete your own account", 409, "SELF_DELETE_NOT_ALLOWED");
  if (String(current.role_name).toLowerCase() === "super_admin") throw new AppError("Super admin accounts cannot be deleted", 409, "PROTECTED_ADMIN");
  await repository.softDelete(adminId);
  await logoutAllDevices({ userType: "admin", userId: adminId });
};
const resetAdminPassword = async (adminId, password, actor) => {
  const current = await getAdmin(adminId);
  if (Number(actor.id) === Number(adminId)) {
    throw new AppError("Use the authenticated change-password endpoint for your own account", 409, "USE_CHANGE_PASSWORD");
  }
  if (String(current.role_name).toLowerCase() === "super_admin" && String(actor.role).toLowerCase() !== "super_admin") {
    throw new AppError("Only a super admin may reset a super admin password", 403, "SUPER_ADMIN_REQUIRED");
  }
  validatePasswordStrength(password);
  await repository.updatePasswordHash(adminId, await hashPassword(password));
  await logoutAllDevices({ userType: "admin", userId: adminId });
};
module.exports = { getAdmin, listAdmins, createAdmin, updateAdmin, deleteAdmin, resetAdminPassword };
