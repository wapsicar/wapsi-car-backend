"use strict";
const repository = require("../repositories/userAddress.repository");
const cityRepository = require("../../cities/repositories/city.repository");
const { runInTransaction } = require("../../../services/transaction.service");
const AppError = require("../../../utils/AppError");

const MAX_ADDRESSES = 20;
const listAddresses = (userId) => repository.findAll(userId);
const getAddress = async (userId, addressId) => {
  const address = await repository.findById(userId, addressId);
  if (!address) throw new AppError("Address not found", 404, "USER_ADDRESS_NOT_FOUND");
  return address;
};
const assertCity = async (cityId) => {
  if (cityId && !(await cityRepository.findById(cityId, { activeOnly: true }))) {
    throw new AppError("City not found or inactive", 422, "INVALID_CITY_ID");
  }
};
const createAddress = async (userId, data) => {
  await assertCity(data.cityId);
  const addressId = await runInTransaction(async (connection) => {
    const count = await repository.lockAndCount(connection, userId);
    if (count >= MAX_ADDRESSES) {
      throw new AppError(`A user may save at most ${MAX_ADDRESSES} addresses`, 409, "ADDRESS_LIMIT_REACHED");
    }
    const isDefault = data.isDefault || count === 0;
    if (isDefault) await repository.clearDefault(connection, userId);
    return repository.create(connection, userId, { ...data, isDefault });
  }, { retries: 2 });
  return getAddress(userId, addressId);
};
const updateAddress = async (userId, addressId, changes) => {
  await getAddress(userId, addressId);
  await assertCity(changes.cityId);
  await runInTransaction(async (connection) => {
    if (changes.isDefault) await repository.clearDefault(connection, userId);
    await repository.update(connection, userId, addressId, changes);
  }, { retries: 2 });
  return getAddress(userId, addressId);
};
const deleteAddress = async (userId, addressId) => {
  const current = await getAddress(userId, addressId);
  await runInTransaction(async (connection) => {
    await repository.remove(connection, userId, addressId);
    if (current.is_default) await repository.setFallbackDefault(connection, userId);
  }, { retries: 2 });
};
module.exports = { MAX_ADDRESSES, listAddresses, getAddress, createAddress, updateAddress, deleteAddress };
