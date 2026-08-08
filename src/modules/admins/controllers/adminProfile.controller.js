"use strict";
const service = require("../services/adminProfile.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { admin: await service.getProfile(req.auth.id) }, "Admin profile fetched successfully"));
const update = asyncHandler(async (req, res) => ApiResponse.success(res, { admin: await service.updateProfile(req.auth.id, req.body, req.auth.role) }, "Admin profile updated successfully"));
module.exports = { get, update };
