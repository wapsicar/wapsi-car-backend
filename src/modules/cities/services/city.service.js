"use strict";

const cityRepository = require("../repositories/city.repository");
const AppError = require("../../../utils/AppError");
const { buildPaginationMeta } = require("../../../utils/pagination");

const getPublicCities = () => cityRepository.findPublic();

const getCity = async (cityId, { activeOnly = false } = {}) => {
  const city = await cityRepository.findById(cityId, { activeOnly });

  if (!city) {
    throw new AppError("City not found", 404, "CITY_NOT_FOUND");
  }

  return city;
};

const listCities = async (filters) => {
  const result = await cityRepository.findAll(filters);

  return {
    cities: result.rows,
    pagination: buildPaginationMeta(result)
  };
};

const assertUnique = async ({ cityName, provinceName, excludeCityId }) => {
  const duplicate = await cityRepository.findDuplicate({
    cityName,
    provinceName,
    excludeCityId
  });

  if (duplicate) {
    throw new AppError(
      "A city with this name and province already exists",
      409,
      "CITY_ALREADY_EXISTS"
    );
  }
};

const createCity = async ({ cityName, provinceName, status = "active" }) => {
  await assertUnique({ cityName, provinceName });
  const cityId = await cityRepository.create({ cityName, provinceName, status });
  return getCity(cityId);
};

const updateCity = async (cityId, changes) => {
  const current = await getCity(cityId);
  const cityName = changes.cityName ?? current.city_name;
  const provinceName = changes.provinceName ?? current.province_name;

  if (changes.cityName !== undefined || changes.provinceName !== undefined) {
    await assertUnique({ cityName, provinceName, excludeCityId: cityId });
  }

  await cityRepository.update(cityId, changes);
  return getCity(cityId);
};

const deleteCity = async (cityId) => {
  await getCity(cityId);
  await cityRepository.remove(cityId);
};

module.exports = {
  getPublicCities,
  getCity,
  listCities,
  createCity,
  updateCity,
  deleteCity
};
