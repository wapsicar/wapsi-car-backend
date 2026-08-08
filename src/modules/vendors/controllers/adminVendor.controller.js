"use strict";
const service = require("../services/adminVendor.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const mapBody = (body) => ({ vendorName: body.vendor_name, ownerName: body.owner_name, mobile: body.mobile, alternateMobile: body.alternate_mobile, email: body.email, password: body.password, cnic: body.cnic, ntn: body.ntn, address: body.address, cityId: body.city_id, logoUrl: body.logo_url, commissionPercentage: body.commission_percentage, minimumWalletBalance: body.minimum_wallet_balance, status: body.status });
const list = asyncHandler(async (req, res) => { const result = await service.listVendors(req.query); return ApiResponse.paginated(res, result.vendors, result.pagination, "Vendors fetched successfully"); });
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { vendor: await service.getVendor(req.params.vendorId) }, "Vendor fetched successfully"));
const create = asyncHandler(async (req, res) => ApiResponse.created(res, { vendor: await service.createVendor(mapBody(req.body), req.auth.id) }, "Vendor created successfully"));
const update = asyncHandler(async (req, res) => ApiResponse.success(res, { vendor: await service.updateVendor(req.params.vendorId, mapBody(req.body), req.auth.id) }, "Vendor updated successfully"));
const updateStatus = asyncHandler(async (req, res) => ApiResponse.success(res, { vendor: await service.updateVendorStatus(req.params.vendorId, req.body.status, req.auth.id) }, "Vendor status updated successfully"));
const resetPassword = asyncHandler(async (req, res) => {
  await service.resetVendorPassword(req.params.vendorId, req.body.password);
  return ApiResponse.success(res, null, "Vendor password reset successfully");
});
const remove = asyncHandler(async (req, res) => { await service.deleteVendor(req.params.vendorId); return ApiResponse.noContent(res); });
module.exports = { list, get, create, update, updateStatus, resetPassword, remove };
