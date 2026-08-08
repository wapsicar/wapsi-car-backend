"use strict";
const service = require("../services/vendorCities.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const list = asyncHandler(async (req, res) => ApiResponse.success(res, { cities: await service.list(req.auth.id) }, "Vendor cities fetched successfully"));
const replace = asyncHandler(async (req, res) => ApiResponse.success(res, { cities: await service.replace(req.auth.id, req.body.city_ids) }, "Vendor cities updated successfully"));
module.exports = { list, replace };
