"use strict";

const service = require("../services/vehicleType.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");

const toServiceData = (body) => ({
  vehicleName: body.vehicle_name,
  seatingCapacity: body.seating_capacity,
  imageUrl: body.image_url,
  sortOrder: body.sort_order,
  status: body.status
});

const listPublic = asyncHandler(async (_req, res) =>
  ApiResponse.success(res, { vehicle_types: await service.getPublicVehicleTypes() }, "Vehicle types fetched successfully")
);
const getPublic = asyncHandler(async (req, res) =>
  ApiResponse.success(res, { vehicle_type: await service.getVehicleType(req.params.vehicleTypeId, { activeOnly: true }) }, "Vehicle type fetched successfully")
);
const listAdmin = asyncHandler(async (req, res) => {
  const result = await service.listVehicleTypes(req.query);
  return ApiResponse.paginated(res, result.vehicleTypes, result.pagination, "Vehicle types fetched successfully");
});
const getAdmin = asyncHandler(async (req, res) =>
  ApiResponse.success(res, { vehicle_type: await service.getVehicleType(req.params.vehicleTypeId) }, "Vehicle type fetched successfully")
);
const create = asyncHandler(async (req, res) =>
  ApiResponse.created(res, { vehicle_type: await service.createVehicleType(toServiceData(req.body)) }, "Vehicle type created successfully")
);
const update = asyncHandler(async (req, res) =>
  ApiResponse.success(res, { vehicle_type: await service.updateVehicleType(req.params.vehicleTypeId, toServiceData(req.body)) }, "Vehicle type updated successfully")
);
const remove = asyncHandler(async (req, res) => {
  await service.deleteVehicleType(req.params.vehicleTypeId);
  return ApiResponse.noContent(res);
});

module.exports = { listPublic, getPublic, listAdmin, getAdmin, create, update, remove };
