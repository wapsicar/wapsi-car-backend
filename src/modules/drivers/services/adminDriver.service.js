"use strict";
const repository = require("../repositories/driver.repository");
const { logoutAllDevices } = require("../../../services/refreshToken.service");
const { buildPaginationMeta } = require("../../../utils/pagination");
const AppError = require("../../../utils/AppError");
const getDriver = async (driverId) => { const driver = await repository.getDetailsById(driverId); if (!driver) throw new AppError("Driver not found", 404, "DRIVER_NOT_FOUND"); return driver; };
const listDrivers = async (filters) => { const query = { vendorId: filters.vendor_id, cityId: filters.city_id, status: filters.status, availabilityStatus: filters.availability_status,
  search: filters.search, limit: filters.limit, offset: (filters.page - 1) * filters.limit }; const [rows, total] = await Promise.all([repository.list(query), repository.count(query)]);
  return { drivers: rows, pagination: buildPaginationMeta({ total, page: filters.page, limit: filters.limit }) }; };
const updateStatus = async (driverId, status, adminId) => { const current = await getDriver(driverId); if (status !== "approved" && await repository.hasActiveAssignment(driverId)) throw new AppError("Driver has an active booking", 409, "DRIVER_HAS_ACTIVE_BOOKING");
  await repository.updateStatus({ driverId, status, approvedByAdminId: adminId }); if (status !== current.status) await logoutAllDevices({ userType: "driver", userId: driverId }); return getDriver(driverId); };
const deleteDriver = async (driverId) => { await getDriver(driverId); if (await repository.hasActiveAssignment(driverId)) throw new AppError("Driver has an active booking", 409, "DRIVER_HAS_ACTIVE_BOOKING");
  await repository.softDelete(driverId); await logoutAllDevices({ userType: "driver", userId: driverId }); };
module.exports = { getDriver, listDrivers, updateStatus, deleteDriver };
