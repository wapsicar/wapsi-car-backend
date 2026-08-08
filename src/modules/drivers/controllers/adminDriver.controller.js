"use strict";
const service = require("../services/adminDriver.service"); const ApiResponse = require("../../../utils/apiResponse"); const asyncHandler = require("../../../utils/asyncHandler");
const list = asyncHandler(async (req, res) => { const result = await service.listDrivers(req.query); return ApiResponse.paginated(res, result.drivers, result.pagination, "Drivers fetched successfully"); });
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { driver: await service.getDriver(req.params.driverId) }, "Driver fetched successfully"));
const status = asyncHandler(async (req, res) => ApiResponse.success(res, { driver: await service.updateStatus(req.params.driverId, req.body.status, req.auth.id) }, "Driver status updated successfully"));
const remove = asyncHandler(async (req, res) => { await service.deleteDriver(req.params.driverId); return ApiResponse.noContent(res); });
module.exports = { list, get, status, remove };
