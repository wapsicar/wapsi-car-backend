"use strict";
const service = require("../services/deviceToken.service"); const ApiResponse = require("../../../utils/apiResponse"); const asyncHandler = require("../../../utils/asyncHandler");
const register = asyncHandler(async (req, res) => { await service.register(req.auth.accountType, req.auth.id, { token: req.body.token, platform: req.body.platform, deviceId: req.body.device_id }); return ApiResponse.success(res, null, "Device token registered successfully"); });
const remove = asyncHandler(async (req, res) => { await service.remove(req.auth.accountType, req.auth.id, req.body.token); return ApiResponse.noContent(res); }); module.exports = { register, remove };
