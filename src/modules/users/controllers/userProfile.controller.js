"use strict";
const service = require("../services/userProfile.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const mapBody = (body) => ({ fullName: body.full_name, mobile: body.mobile, email: body.email, profileImageUrl: body.profile_image_url });
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { user: await service.getProfile(req.auth.id) }, "User profile fetched successfully"));
const update = asyncHandler(async (req, res) => ApiResponse.success(res, { user: await service.updateProfile(req.auth.id, mapBody(req.body)) }, "User profile updated successfully"));
module.exports = { get, update };
