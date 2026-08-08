"use strict";
const service = require("../services/adminVehicle.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const list = asyncHandler(async (req, res) => { const result = await service.listVehicles(req.query); return ApiResponse.paginated(res, result.vehicles, result.pagination, "Vehicles fetched successfully"); });
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { vehicle: await service.getVehicle(req.params.vehicleId) }, "Vehicle fetched successfully"));
const updateStatus = asyncHandler(async (req, res) => ApiResponse.success(res, { vehicle: await service.updateStatus(req.params.vehicleId, req.body.status, req.auth.id) }, "Vehicle status updated successfully"));
const remove = asyncHandler(async (req, res) => { await service.deleteVehicle(req.params.vehicleId); return ApiResponse.noContent(res); });
module.exports = { list, get, updateStatus, remove };
