"use strict";
const repository = require("../repositories/user.repository");
const { logoutAllDevices } = require("../../../services/refreshToken.service");
const { buildPaginationMeta } = require("../../../utils/pagination");
const AppError = require("../../../utils/AppError");

const getUser = async (userId) => {
  const user = await repository.findById(userId);
  if (!user) throw new AppError("User not found", 404, "USER_NOT_FOUND");
  return user;
};
const listUsers = async (filters) => {
  const result = await repository.findAll(filters);
  return { users: result.rows, pagination: buildPaginationMeta(result) };
};
const updateUserStatus = async (userId, status) => {
  const current = await getUser(userId);
  await repository.update(userId, { status });
  if (status !== current.status) await logoutAllDevices({ userType: "user", userId });
  return getUser(userId);
};
const deleteUser = async (userId) => {
  await getUser(userId);
  await repository.softDelete(userId);
  await logoutAllDevices({ userType: "user", userId });
};
module.exports = { getUser, listUsers, updateUserStatus, deleteUser };
