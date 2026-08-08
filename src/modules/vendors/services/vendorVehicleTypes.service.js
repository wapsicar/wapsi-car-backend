"use strict";
const vendorRepository = require("../repositories/vendor.repository");
const repository = require("../repositories/vendorVehicleTypes.repository");
const catalog = require("../../vehicle-types/repositories/vehicleType.repository");
const { runInTransaction } = require("../../../services/transaction.service");
const AppError = require("../../../utils/AppError");
const assertVendor = async (vendorId) => { if (!(await vendorRepository.findById(vendorId))) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND"); };
const list = async (vendorId) => { await assertVendor(vendorId); return repository.findAll(vendorId); };
const replace = async (vendorId, ids) => {
  await assertVendor(vendorId);
  const records = await catalog.findActiveByIds(ids);
  if (records.length !== ids.length) throw new AppError("One or more vehicle types do not exist or are inactive", 422, "INVALID_VEHICLE_TYPE_ID");
  await runInTransaction((connection) => repository.replace(connection, vendorId, ids), { retries: 2 });
  return repository.findAll(vendorId);
};
module.exports = { list, replace };
