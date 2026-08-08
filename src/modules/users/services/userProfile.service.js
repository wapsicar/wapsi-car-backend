"use strict";
const repository = require("../repositories/user.repository");
const addressRepository = require("../repositories/userAddress.repository");
const AppError = require("../../../utils/AppError");

const getProfile = async (userId) => {
  const user = await repository.findById(userId);
  if (!user) throw new AppError("User not found", 404, "USER_NOT_FOUND");
  return { ...user, addresses: await addressRepository.findAll(userId) };
};
const updateProfile = async (userId, changes) => {
  const current = await repository.findById(userId);
  if (!current) throw new AppError("User not found", 404, "USER_NOT_FOUND");
  if (changes.mobile !== undefined || changes.email !== undefined) {
    const duplicate = await repository.findDuplicate({
      mobile: changes.mobile ?? current.mobile,
      email: changes.email ?? current.email,
      excludeUserId: userId
    });
    if (duplicate) throw new AppError("Mobile number or email is already in use", 409, "USER_ALREADY_EXISTS");
  }
  await repository.update(userId, changes);
  return getProfile(userId);
};
module.exports = { getProfile, updateProfile };
