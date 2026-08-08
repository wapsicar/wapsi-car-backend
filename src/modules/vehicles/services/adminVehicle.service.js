"use strict";
const repository = require("../repositories/vehicle.repository");
const { buildPaginationMeta } = require("../../../utils/pagination");
const AppError = require("../../../utils/AppError");
const getVehicle = async (vehicleId) => {
  const vehicle = await repository.getDetailsById(vehicleId);
  if (!vehicle) throw new AppError("Vehicle not found", 404, "VEHICLE_NOT_FOUND");
  return vehicle;
};
const listVehicles = async (filters) => {
  const offset = (filters.page - 1) * filters.limit;
  const query = { vendorId: filters.vendor_id, vehicleTypeId: filters.vehicle_type_id, status: filters.status,
    availabilityStatus: filters.availability_status, acStatus: filters.ac_status, search: filters.search, limit: filters.limit, offset };
  const [rows, total] = await Promise.all([repository.list(query), repository.count(query)]);
  return { vehicles: rows, pagination: buildPaginationMeta({ total, page: filters.page, limit: filters.limit }) };
};
const updateStatus = async (vehicleId, status, adminId) => {
  await getVehicle(vehicleId);
  if (await repository.hasActiveBooking(vehicleId) && status !== "approved") throw new AppError("Vehicle has an active booking", 409, "VEHICLE_HAS_ACTIVE_BOOKING");
  await repository.updateStatus({ vehicleId, status, approvedByAdminId: adminId });
  return getVehicle(vehicleId);
};
const deleteVehicle = async (vehicleId) => {
  await getVehicle(vehicleId);
  if (await repository.hasActiveBooking(vehicleId)) throw new AppError("Vehicle has an active booking", 409, "VEHICLE_HAS_ACTIVE_BOOKING");
  await repository.softDelete(vehicleId);
};
module.exports = { getVehicle, listVehicles, updateStatus, deleteVehicle };
