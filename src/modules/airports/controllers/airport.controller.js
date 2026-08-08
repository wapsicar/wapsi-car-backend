"use strict";

const service = require("../services/airport.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");
const mapBody = (body) => ({ airportName: body.airport_name, airportCode: body.airport_code, status: body.status });
const listPublic = asyncHandler(async (_req, res) => ApiResponse.success(res, { airports: await service.getPublicAirports() }, "Airports fetched successfully"));
const getPublic = asyncHandler(async (req, res) => ApiResponse.success(res, { airport: await service.getAirport(req.params.airportId, { activeOnly: true }) }, "Airport fetched successfully"));
const listAdmin = asyncHandler(async (req, res) => {
  const result = await service.listAirports(req.query);
  return ApiResponse.paginated(res, result.airports, result.pagination, "Airports fetched successfully");
});
const getAdmin = asyncHandler(async (req, res) => ApiResponse.success(res, { airport: await service.getAirport(req.params.airportId) }, "Airport fetched successfully"));
const create = asyncHandler(async (req, res) => ApiResponse.created(res, { airport: await service.createAirport(mapBody(req.body)) }, "Airport created successfully"));
const update = asyncHandler(async (req, res) => ApiResponse.success(res, { airport: await service.updateAirport(req.params.airportId, mapBody(req.body)) }, "Airport updated successfully"));
const remove = asyncHandler(async (req, res) => { await service.deleteAirport(req.params.airportId); return ApiResponse.noContent(res); });
module.exports = { listPublic, getPublic, listAdmin, getAdmin, create, update, remove };
