"use strict";
const repository = require("../repositories/driver.repository");
const cityRepository = require("../../cities/repositories/city.repository");
const vendorCities = require("../../vendors/repositories/vendorCities.repository");
const { validatePasswordStrength, hashPassword } = require("../../../services/password.service");
const { logoutAllDevices } = require("../../../services/refreshToken.service");
const { buildPaginationMeta } = require("../../../utils/pagination");
const AppError = require("../../../utils/AppError");
const getDriver = async (vendorId, driverId) => { const driver = await repository.findVendorDriverById({ vendorId, driverId }); if (!driver) throw new AppError("Driver not found", 404, "DRIVER_NOT_FOUND"); return driver; };
const assertCity = async (vendorId, cityId) => {
  if (cityId === null || cityId === undefined) return;
  const [city, assigned] = await Promise.all([cityRepository.findById(cityId, { activeOnly: true }), vendorCities.findAll(vendorId)]);
  if (!city || !assigned.some((item) => Number(item.city_id) === Number(cityId) && item.status === "active")) throw new AppError("City is not active or assigned to this vendor", 422, "INVALID_CITY_ID");
};
const assertUnique = async (data, excludedId = null) => {
  const checks = await Promise.all([repository.mobileExists(data.mobile, excludedId), repository.emailExists(data.email, excludedId), repository.cnicExists(data.cnic, excludedId), repository.drivingLicenceExists(data.drivingLicenceNumber, excludedId)]);
  if (checks.some(Boolean)) throw new AppError("Driver mobile, email, CNIC, or licence already exists", 409, "DRIVER_ALREADY_EXISTS");
};
const listDrivers = async (vendorId, filters) => { const query = { vendorId, cityId: filters.city_id, status: filters.status, availabilityStatus: filters.availability_status,
  search: filters.search, limit: filters.limit, offset: (filters.page - 1) * filters.limit }; const [rows, total] = await Promise.all([repository.list(query), repository.count(query)]);
  return { drivers: rows, pagination: buildPaginationMeta({ total, page: filters.page, limit: filters.limit }) }; };
const createDriver = async (vendorId, data) => { await assertCity(vendorId, data.cityId); await assertUnique(data); validatePasswordStrength(data.password);
  const passwordHash = await hashPassword(data.password); const safe = { ...data, vendorId, passwordHash, status: "pending", availabilityStatus: "offline" }; delete safe.password; return repository.create(safe); };
const merged = (current, changes) => ({ vendorId: current.vendor_id, fullName: changes.fullName ?? current.full_name, fatherName: changes.fatherName !== undefined ? changes.fatherName : current.father_name,
  mobile: changes.mobile ?? current.mobile, email: changes.email !== undefined ? changes.email : current.email, cnic: changes.cnic ?? current.cnic,
  cnicExpiryDate: changes.cnicExpiryDate !== undefined ? changes.cnicExpiryDate : current.cnic_expiry_date, drivingLicenceNumber: changes.drivingLicenceNumber ?? current.driving_licence_number,
  licenceExpiryDate: changes.licenceExpiryDate !== undefined ? changes.licenceExpiryDate : current.licence_expiry_date, address: changes.address !== undefined ? changes.address : current.address,
  cityId: changes.cityId !== undefined ? changes.cityId : current.city_id, profileImageUrl: changes.profileImageUrl !== undefined ? changes.profileImageUrl : current.profile_image_url });
const updateDriver = async (vendorId, driverId, changes) => { const current = await getDriver(vendorId, driverId); if (changes.cityId !== undefined) await assertCity(vendorId, changes.cityId);
  await assertUnique({ mobile: changes.mobile ?? current.mobile, email: changes.email !== undefined ? changes.email : current.email, cnic: changes.cnic ?? current.cnic,
    drivingLicenceNumber: changes.drivingLicenceNumber ?? current.driving_licence_number }, driverId); await repository.update({ driverId, ...merged(current, changes) });
  if (current.status === "approved") { await repository.updateStatus({ driverId, status: "pending" }); await logoutAllDevices({ userType: "driver", userId: driverId }); } return getDriver(vendorId, driverId); };
const updateAvailability = async (vendorId, driverId, availabilityStatus) => { const driver = await getDriver(vendorId, driverId);
  if (!["available", "offline"].includes(availabilityStatus)) throw new AppError("Vendor may only mark a driver available or offline", 422, "INVALID_AVAILABILITY_STATUS");
  if (availabilityStatus === "available" && driver.status !== "approved") throw new AppError("Only approved drivers can be available", 409, "DRIVER_NOT_APPROVED");
  if (await repository.hasActiveAssignment(driverId)) throw new AppError("Driver has an active booking", 409, "DRIVER_HAS_ACTIVE_BOOKING");
  await repository.updateAvailabilityStatus({ driverId, availabilityStatus }); return getDriver(vendorId, driverId); };
const resetPassword = async (vendorId, driverId, password) => { await getDriver(vendorId, driverId); validatePasswordStrength(password); await repository.updatePassword({ driverId, passwordHash: await hashPassword(password) }); await logoutAllDevices({ userType: "driver", userId: driverId }); };
const deleteDriver = async (vendorId, driverId) => { await getDriver(vendorId, driverId); if (await repository.hasActiveAssignment(driverId)) throw new AppError("Driver has an active booking", 409, "DRIVER_HAS_ACTIVE_BOOKING"); await repository.softDelete(driverId); await logoutAllDevices({ userType: "driver", userId: driverId }); };
module.exports = { getDriver, listDrivers, createDriver, updateDriver, updateAvailability, resetPassword, deleteDriver };
