"use strict";
const service = require("../services/vendorVehicleTypes.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const list = asyncHandler(async (req, res) => ApiResponse.success(res, { vehicle_types: await service.list(req.auth.id) }, "Vendor vehicle types fetched successfully"));
const replace = asyncHandler(async (req, res) => ApiResponse.success(res, { vehicle_types: await service.replace(req.auth.id, req.body.vehicle_type_ids) }, "Vendor vehicle types updated successfully"));
module.exports = { list, replace };
