"use strict";
const service = require("../services/admin.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const mapBody = (body) => ({ name: body.name, email: body.email, mobile: body.mobile, password: body.password, roleId: body.role_id, status: body.status });
const list = asyncHandler(async (req, res) => { const result = await service.listAdmins(req.query); return ApiResponse.paginated(res, result.admins, result.pagination, "Admins fetched successfully"); });
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { admin: await service.getAdmin(req.params.adminId) }, "Admin fetched successfully"));
const create = asyncHandler(async (req, res) => ApiResponse.created(res, { admin: await service.createAdmin(mapBody(req.body), req.auth.role) }, "Admin created successfully"));
const update = asyncHandler(async (req, res) => ApiResponse.success(res, { admin: await service.updateAdmin(req.params.adminId, mapBody(req.body), req.auth) }, "Admin updated successfully"));
const remove = asyncHandler(async (req, res) => { await service.deleteAdmin(req.params.adminId, req.auth); return ApiResponse.noContent(res); });
const resetPassword = asyncHandler(async (req, res) => {
  await service.resetAdminPassword(req.params.adminId, req.body.password, req.auth);
  return ApiResponse.success(res, null, "Admin password reset successfully");
});
module.exports = { list, get, create, update, remove, resetPassword };
