"use strict";
const service = require("../services/vendorProfile.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const mapBody = (body) => ({ vendorName: body.vendor_name, ownerName: body.owner_name, alternateMobile: body.alternate_mobile, email: body.email, address: body.address, cityId: body.city_id, logoUrl: body.logo_url });
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { vendor: await service.getProfile(req.auth.id) }, "Vendor profile fetched successfully"));
const update = asyncHandler(async (req, res) => ApiResponse.success(res, { vendor: await service.updateProfile(req.auth.id, mapBody(req.body)) }, "Vendor profile updated successfully"));
module.exports = { get, update };
