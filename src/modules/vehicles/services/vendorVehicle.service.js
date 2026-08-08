"use strict";
const repository = require("../repositories/vehicle.repository");
const vehicleTypeRepository = require("../../vehicle-types/repositories/vehicleType.repository");
const vendorVehicleTypes = require("../../vendors/repositories/vendorVehicleTypes.repository");
const { buildPaginationMeta } = require("../../../utils/pagination");
const AppError = require("../../../utils/AppError");
const getVehicle = async (vendorId, vehicleId) => {
  const vehicle = await repository.findVendorVehicleById({ vendorId, vehicleId });
  if (!vehicle) throw new AppError("Vehicle not found", 404, "VEHICLE_NOT_FOUND");
  return vehicle;
};
const assertVehicleType = async (vendorId, vehicleTypeId) => {
  const type = await vehicleTypeRepository.findById(vehicleTypeId, { activeOnly: true });
  const assignments = await vendorVehicleTypes.findAll(vendorId);
  if (!type || !assignments.some((item) => Number(item.id) === Number(vehicleTypeId))) {
    throw new AppError("Vehicle type is not active or assigned to this vendor", 422, "INVALID_VEHICLE_TYPE_ID");
  }
};
const assertRegistration = async (registrationNumber, excludedVehicleId = null) => {
  if (await repository.registrationNumberExists(registrationNumber, excludedVehicleId)) {
    throw new AppError("Registration number already exists", 409, "REGISTRATION_NUMBER_EXISTS");
  }
};
const listVehicles = async (vendorId, filters) => {
  const offset = (filters.page - 1) * filters.limit;
  const query = { vendorId, vehicleTypeId: filters.vehicle_type_id, availabilityStatus: filters.availability_status,
    onlyAssignable: filters.only_assignable, status: filters.status, search: filters.search, limit: filters.limit, offset };
  const [rows, total] = await Promise.all([repository.listByVendor(query), repository.countByVendor(query)]);
  return { vehicles: rows, pagination: buildPaginationMeta({ total, page: filters.page, limit: filters.limit }) };
};
const mapCurrent = (current, changes) => ({
  vendorId: current.vendor_id, vehicleTypeId: changes.vehicleTypeId ?? current.vehicle_type_id,
  make: changes.make ?? current.make, model: changes.model ?? current.model, modelYear: changes.modelYear !== undefined ? changes.modelYear : current.model_year,
  registrationNumber: changes.registrationNumber ?? current.registration_number, color: changes.color !== undefined ? changes.color : current.color,
  ownerName: changes.ownerName !== undefined ? changes.ownerName : current.owner_name,
  seatingCapacity: changes.seatingCapacity !== undefined ? changes.seatingCapacity : current.seating_capacity,
  acStatus: changes.acStatus ?? current.ac_status, frontImageUrl: changes.frontImageUrl !== undefined ? changes.frontImageUrl : current.front_image_url,
  backImageUrl: changes.backImageUrl !== undefined ? changes.backImageUrl : current.back_image_url
});
const createVehicle = async (vendorId, data) => {
  await assertVehicleType(vendorId, data.vehicleTypeId);
  await assertRegistration(data.registrationNumber);
  return repository.create({ ...data, vendorId, status: "pending", availabilityStatus: "inactive" });
};
const updateVehicle = async (vendorId, vehicleId, changes) => {
  const current = await getVehicle(vendorId, vehicleId);
  if (changes.vehicleTypeId !== undefined) await assertVehicleType(vendorId, changes.vehicleTypeId);
  if (changes.registrationNumber !== undefined) await assertRegistration(changes.registrationNumber, vehicleId);
  await repository.update({ vehicleId, ...mapCurrent(current, changes) });
  if (current.status === "approved") await repository.updateStatus({ vehicleId, status: "pending" });
  return getVehicle(vendorId, vehicleId);
};
const updateAvailability = async (vendorId, vehicleId, availabilityStatus) => {
  const current = await getVehicle(vendorId, vehicleId);
  if (!['available', 'inactive'].includes(availabilityStatus)) throw new AppError("Vendor may only mark a vehicle available or inactive", 422, "INVALID_AVAILABILITY_STATUS");
  if (availabilityStatus === "available" && (current.status !== "approved" || current.ac_status !== "available")) {
    throw new AppError("Only an approved vehicle with available AC can be made available", 409, "VEHICLE_NOT_ASSIGNABLE");
  }
  if (await repository.hasActiveBooking(vehicleId)) throw new AppError("Vehicle has an active booking", 409, "VEHICLE_HAS_ACTIVE_BOOKING");
  await repository.updateAvailabilityStatus({ vehicleId, availabilityStatus });
  return getVehicle(vendorId, vehicleId);
};
const deleteVehicle = async (vendorId, vehicleId) => {
  await getVehicle(vendorId, vehicleId);
  if (await repository.hasActiveBooking(vehicleId)) throw new AppError("Vehicle has an active booking", 409, "VEHICLE_HAS_ACTIVE_BOOKING");
  await repository.softDelete(vehicleId);
};
module.exports = { getVehicle, listVehicles, createVehicle, updateVehicle, updateAvailability, deleteVehicle };
