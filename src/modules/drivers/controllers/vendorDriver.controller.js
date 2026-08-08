"use strict";
const service = require("../services/vendorDriver.service"); const ApiResponse = require("../../../utils/apiResponse"); const asyncHandler = require("../../../utils/asyncHandler");
const map = (b) => ({ fullName: b.full_name, fatherName: b.father_name, mobile: b.mobile, email: b.email, password: b.password, cnic: b.cnic,
  cnicExpiryDate: b.cnic_expiry_date, drivingLicenceNumber: b.driving_licence_number, licenceExpiryDate: b.licence_expiry_date, address: b.address,
  cityId: b.city_id, profileImageUrl: b.profile_image_url });
const list = asyncHandler(async (req, res) => { const result = await service.listDrivers(req.auth.id, req.query); return ApiResponse.paginated(res, result.drivers, result.pagination, "Drivers fetched successfully"); });
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { driver: await service.getDriver(req.auth.id, req.params.driverId) }, "Driver fetched successfully"));
const create = asyncHandler(async (req, res) => ApiResponse.created(res, { driver: await service.createDriver(req.auth.id, map(req.body)) }, "Driver created successfully"));
const update = asyncHandler(async (req, res) => ApiResponse.success(res, { driver: await service.updateDriver(req.auth.id, req.params.driverId, map(req.body)) }, "Driver updated successfully"));
const availability = asyncHandler(async (req, res) => ApiResponse.success(res, { driver: await service.updateAvailability(req.auth.id, req.params.driverId, req.body.availability_status) }, "Driver availability updated successfully"));
const resetPassword = asyncHandler(async (req, res) => { await service.resetPassword(req.auth.id, req.params.driverId, req.body.password); return ApiResponse.success(res, null, "Driver password reset successfully"); });
const remove = asyncHandler(async (req, res) => { await service.deleteDriver(req.auth.id, req.params.driverId); return ApiResponse.noContent(res); });
module.exports = { list, get, create, update, availability, resetPassword, remove };
