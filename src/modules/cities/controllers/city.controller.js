"use strict";

const cityService = require("../services/city.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");

const listPublic = asyncHandler(async (req, res) => {
  const cities = await cityService.getPublicCities();
  return ApiResponse.success(res, { cities }, "Cities fetched successfully");
});

const getPublic = asyncHandler(async (req, res) => {
  const city = await cityService.getCity(req.params.cityId, { activeOnly: true });
  return ApiResponse.success(res, { city }, "City fetched successfully");
});

const listAdmin = asyncHandler(async (req, res) => {
  const result = await cityService.listCities(req.query);
  return ApiResponse.paginated(
    res,
    result.cities,
    result.pagination,
    "Cities fetched successfully"
  );
});

const getAdmin = asyncHandler(async (req, res) => {
  const city = await cityService.getCity(req.params.cityId);
  return ApiResponse.success(res, { city }, "City fetched successfully");
});

const create = asyncHandler(async (req, res) => {
  const city = await cityService.createCity({
    cityName: req.body.city_name,
    provinceName: req.body.province_name,
    status: req.body.status
  });
  return ApiResponse.created(res, { city }, "City created successfully");
});

const update = asyncHandler(async (req, res) => {
  const city = await cityService.updateCity(req.params.cityId, {
    cityName: req.body.city_name,
    provinceName: req.body.province_name,
    status: req.body.status
  });
  return ApiResponse.success(res, { city }, "City updated successfully");
});

const remove = asyncHandler(async (req, res) => {
  await cityService.deleteCity(req.params.cityId);
  return ApiResponse.noContent(res);
});

module.exports = {
  listPublic,
  getPublic,
  listAdmin,
  getAdmin,
  create,
  update,
  remove
};
