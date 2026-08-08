"use strict";
const service = require("../services/vendorVehicle.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const mapBody = (body) => ({ vehicleTypeId: body.vehicle_type_id, make: body.make, model: body.model, modelYear: body.model_year,
  registrationNumber: body.registration_number, color: body.color, ownerName: body.owner_name, seatingCapacity: body.seating_capacity,
  acStatus: body.ac_status, frontImageUrl: body.front_image_url, backImageUrl: body.back_image_url });
const list = asyncHandler(async (req, res) => { const result = await service.listVehicles(req.auth.id, req.query); return ApiResponse.paginated(res, result.vehicles, result.pagination, "Vehicles fetched successfully"); });
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { vehicle: await service.getVehicle(req.auth.id, req.params.vehicleId) }, "Vehicle fetched successfully"));
const create = asyncHandler(async (req, res) => ApiResponse.created(res, { vehicle: await service.createVehicle(req.auth.id, mapBody(req.body)) }, "Vehicle created successfully"));
const update = asyncHandler(async (req, res) => ApiResponse.success(res, { vehicle: await service.updateVehicle(req.auth.id, req.params.vehicleId, mapBody(req.body)) }, "Vehicle updated successfully"));
const updateAvailability = asyncHandler(async (req, res) => ApiResponse.success(res, { vehicle: await service.updateAvailability(req.auth.id, req.params.vehicleId, req.body.availability_status) }, "Vehicle availability updated successfully"));
const remove = asyncHandler(async (req, res) => { await service.deleteVehicle(req.auth.id, req.params.vehicleId); return ApiResponse.noContent(res); });
module.exports = { list, get, create, update, updateAvailability, remove };
