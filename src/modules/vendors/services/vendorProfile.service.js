"use strict";
const repository = require("../repositories/vendor.repository");
const serviceRepository = require("../repositories/vendorServices.repository");
const cityAssignmentRepository = require("../repositories/vendorCities.repository");
const vehicleTypeRepository = require("../repositories/vendorVehicleTypes.repository");
const cityRepository = require("../../cities/repositories/city.repository");
const AppError = require("../../../utils/AppError");

const getProfile = async (vendorId) => {
  const vendor = await repository.findById(vendorId);
  if (!vendor) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
  const [services, serviceCities, vehicleTypes] = await Promise.all([
    serviceRepository.findAll(vendorId), cityAssignmentRepository.findAll(vendorId), vehicleTypeRepository.findAll(vendorId)
  ]);
  return { ...vendor, services, service_cities: serviceCities, vehicle_types: vehicleTypes };
};
const updateProfile = async (vendorId, changes) => {
  const current = await repository.findById(vendorId);
  if (!current) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
  if (changes.cityId !== undefined && !(await cityRepository.findById(changes.cityId, { activeOnly: true }))) {
    throw new AppError("City not found or inactive", 422, "INVALID_CITY_ID");
  }
  if (changes.email !== undefined && await repository.findDuplicate({ email: changes.email, mobile: current.mobile, cnic: current.cnic, excludeVendorId: vendorId })) {
    throw new AppError("Vendor email already exists", 409, "VENDOR_ALREADY_EXISTS");
  }
  await repository.update(vendorId, changes);
  return getProfile(vendorId);
};
module.exports = { getProfile, updateProfile };
