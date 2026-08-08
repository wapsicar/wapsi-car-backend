"use strict";
const service = require("../services/adminUser.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const list = asyncHandler(async (req, res) => { const result = await service.listUsers(req.query); return ApiResponse.paginated(res, result.users, result.pagination, "Users fetched successfully"); });
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { user: await service.getUser(req.params.userId) }, "User fetched successfully"));
const updateStatus = asyncHandler(async (req, res) => ApiResponse.success(res, { user: await service.updateUserStatus(req.params.userId, req.body.status) }, "User status updated successfully"));
const remove = asyncHandler(async (req, res) => { await service.deleteUser(req.params.userId); return ApiResponse.noContent(res); });
module.exports = { list, get, updateStatus, remove };
