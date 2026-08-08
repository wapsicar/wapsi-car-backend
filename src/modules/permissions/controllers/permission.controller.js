"use strict";
const service = require("../services/permission.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const list = asyncHandler(async (_req, res) => ApiResponse.success(res, await service.listPermissions(), "Permissions fetched successfully"));
module.exports = { list };
