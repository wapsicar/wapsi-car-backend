"use strict";

const repository = require("../repositories/airport.repository");
const AppError = require("../../../utils/AppError");
const { buildPaginationMeta } = require("../../../utils/pagination");

const getPublicAirports = () => repository.findPublic();
const getAirport = async (airportId, options = {}) => {
  const airport = await repository.findById(airportId, options);
  if (!airport) throw new AppError("Airport not found", 404, "AIRPORT_NOT_FOUND");
  return airport;
};
const listAirports = async (filters) => {
  const result = await repository.findAll(filters);
  return { airports: result.rows, pagination: buildPaginationMeta(result) };
};
const assertUnique = async (data) => {
  if (await repository.findDuplicate(data)) throw new AppError("Airport name or code already exists", 409, "AIRPORT_ALREADY_EXISTS");
};
const createAirport = async (data) => { await assertUnique(data); return getAirport(await repository.create(data)); };
const updateAirport = async (airportId, changes) => {
  const current = await getAirport(airportId);
  if (changes.airportName !== undefined || changes.airportCode !== undefined) {
    await assertUnique({ airportName: changes.airportName ?? current.airport_name, airportCode: changes.airportCode ?? current.airport_code, excludeAirportId: airportId });
  }
  await repository.update(airportId, changes);
  return getAirport(airportId);
};
const deleteAirport = async (airportId) => { await getAirport(airportId); await repository.remove(airportId); };
module.exports = { getPublicAirports, getAirport, listAirports, createAirport, updateAirport, deleteAirport };
