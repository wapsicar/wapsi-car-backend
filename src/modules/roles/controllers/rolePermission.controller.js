"use strict";
const service = require("../services/rolePermission.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const get = asyncHandler(async (req, res) => ApiResponse.success(res, await service.getRolePermissions(req.params.roleId), "Role permissions fetched successfully"));
const replace = asyncHandler(async (req, res) => ApiResponse.success(res, await service.replaceRolePermissions(req.params.roleId, req.body.permissions), "Role permissions updated successfully"));
module.exports = { get, replace };
