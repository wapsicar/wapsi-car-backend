"use strict";

const service = require("../services/service.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const mapBody = (body) => ({ serviceKey: body.service_key, serviceName: body.service_name, status: body.status });

const listPublic = asyncHandler(async (_req, res) => ApiResponse.success(res, { services: await service.getPublicServices() }, "Services fetched successfully"));
const getPublic = asyncHandler(async (req, res) => ApiResponse.success(res, { service: await service.getService(req.params.serviceId, { activeOnly: true }) }, "Service fetched successfully"));
const listAdmin = asyncHandler(async (req, res) => {
  const result = await service.listServices(req.query);
  return ApiResponse.paginated(res, result.services, result.pagination, "Services fetched successfully");
});
const getAdmin = asyncHandler(async (req, res) => ApiResponse.success(res, { service: await service.getService(req.params.serviceId) }, "Service fetched successfully"));
const create = asyncHandler(async (req, res) => ApiResponse.created(res, { service: await service.createService(mapBody(req.body)) }, "Service created successfully"));
const update = asyncHandler(async (req, res) => ApiResponse.success(res, { service: await service.updateService(req.params.serviceId, mapBody(req.body)) }, "Service updated successfully"));
const remove = asyncHandler(async (req, res) => { await service.deleteService(req.params.serviceId); return ApiResponse.noContent(res); });

module.exports = { listPublic, getPublic, listAdmin, getAdmin, create, update, remove };
