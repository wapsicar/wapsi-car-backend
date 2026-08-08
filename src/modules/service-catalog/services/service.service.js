"use strict";

const repository = require("../repositories/service.repository");
const AppError = require("../../../utils/AppError");
const { buildPaginationMeta } = require("../../../utils/pagination");

const getPublicServices = () => repository.findPublic();
const getService = async (serviceId, options = {}) => {
  const record = await repository.findById(serviceId, options);
  if (!record) throw new AppError("Service not found", 404, "SERVICE_NOT_FOUND");
  return record;
};
const listServices = async (filters) => {
  const result = await repository.findAll(filters);
  return { services: result.rows, pagination: buildPaginationMeta(result) };
};
const assertUnique = async (data) => {
  if (await repository.findDuplicate(data)) {
    throw new AppError("Service key or name already exists", 409, "SERVICE_ALREADY_EXISTS");
  }
};
const createService = async (data) => {
  await assertUnique(data);
  return getService(await repository.create(data));
};
const updateService = async (serviceId, changes) => {
  const current = await getService(serviceId);
  if (changes.serviceKey !== undefined || changes.serviceName !== undefined) {
    await assertUnique({
      serviceKey: changes.serviceKey ?? current.service_key,
      serviceName: changes.serviceName ?? current.service_name,
      excludeServiceId: serviceId
    });
  }
  await repository.update(serviceId, changes);
  return getService(serviceId);
};
const deleteService = async (serviceId) => { await getService(serviceId); await repository.remove(serviceId); };

module.exports = { getPublicServices, getService, listServices, createService, updateService, deleteService };
