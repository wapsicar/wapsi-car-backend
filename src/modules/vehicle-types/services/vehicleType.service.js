"use strict";

const repository = require("../repositories/vehicleType.repository");
const AppError = require("../../../utils/AppError");
const { buildPaginationMeta } = require("../../../utils/pagination");

const getPublicVehicleTypes = () => repository.findPublic();

const getVehicleType = async (vehicleTypeId, options = {}) => {
  const vehicleType = await repository.findById(vehicleTypeId, options);
  if (!vehicleType) throw new AppError("Vehicle type not found", 404, "VEHICLE_TYPE_NOT_FOUND");
  return vehicleType;
};

const listVehicleTypes = async (filters) => {
  const result = await repository.findAll(filters);
  return { vehicleTypes: result.rows, pagination: buildPaginationMeta(result) };
};

const assertUnique = async (vehicleName, excludeVehicleTypeId) => {
  if (await repository.findDuplicate(vehicleName, excludeVehicleTypeId)) {
    throw new AppError("A vehicle type with this name already exists", 409, "VEHICLE_TYPE_ALREADY_EXISTS");
  }
};

const createVehicleType = async (data) => {
  await assertUnique(data.vehicleName);
  const id = await repository.create(data);
  return getVehicleType(id);
};

const updateVehicleType = async (vehicleTypeId, changes) => {
  await getVehicleType(vehicleTypeId);
  if (changes.vehicleName !== undefined) await assertUnique(changes.vehicleName, vehicleTypeId);
  await repository.update(vehicleTypeId, changes);
  return getVehicleType(vehicleTypeId);
};

const deleteVehicleType = async (vehicleTypeId) => {
  await getVehicleType(vehicleTypeId);
  await repository.remove(vehicleTypeId);
};

module.exports = { getPublicVehicleTypes, getVehicleType, listVehicleTypes, createVehicleType, updateVehicleType, deleteVehicleType };
