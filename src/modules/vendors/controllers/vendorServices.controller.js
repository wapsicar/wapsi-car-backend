"use strict";
const service = require("../services/vendorServices.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const list = asyncHandler(async (req, res) => ApiResponse.success(res, { services: await service.list(req.auth.id) }, "Vendor services fetched successfully"));
const replace = asyncHandler(async (req, res) => ApiResponse.success(res, { services: await service.replace(req.auth.id, req.body.service_ids) }, "Vendor services updated successfully"));
module.exports = { list, replace };
