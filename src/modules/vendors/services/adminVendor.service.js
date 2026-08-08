"use strict";
const repository = require("../repositories/vendor.repository");
const cityRepository = require("../../cities/repositories/city.repository");
const { validatePasswordStrength, hashPassword } = require("../../../services/password.service");
const { logoutAllDevices } = require("../../../services/refreshToken.service");
const { runInTransaction } = require("../../../services/transaction.service");
const { buildPaginationMeta } = require("../../../utils/pagination");
const AppError = require("../../../utils/AppError");

const getVendor = async (vendorId) => {
  const vendor = await repository.findById(vendorId);
  if (!vendor) throw new AppError("Vendor not found", 404, "VENDOR_NOT_FOUND");
  return vendor;
};
const listVendors = async (filters) => { const result = await repository.findAll(filters); return { vendors: result.rows, pagination: buildPaginationMeta(result) }; };
const assertCity = async (cityId) => {
  if (!(await cityRepository.findById(cityId, { activeOnly: true }))) throw new AppError("City not found or inactive", 422, "INVALID_CITY_ID");
};
const assertUnique = async ({ email, mobile, cnic, excludeVendorId }) => {
  if (await repository.findDuplicate({ email, mobile, cnic, excludeVendorId })) throw new AppError("Vendor email, mobile, or CNIC already exists", 409, "VENDOR_ALREADY_EXISTS");
};
const createVendor = async (data, actorAdminId) => {
  await assertCity(data.cityId);
  await assertUnique(data);
  validatePasswordStrength(data.password);
  const passwordHash = await hashPassword(data.password);
  const safeData = { ...data, passwordHash, actorAdminId };
  delete safeData.password;
  const vendorId = await runInTransaction(async (connection) => {
    const id = await repository.create(connection, safeData);
    await repository.createWallet(connection, id);
    return id;
  }, { retries: 2 });
  return getVendor(vendorId);
};
const updateVendor = async (vendorId, changes, actorAdminId) => {
  const current = await getVendor(vendorId);
  if (changes.cityId !== undefined) await assertCity(changes.cityId);
  if (changes.email !== undefined || changes.mobile !== undefined || changes.cnic !== undefined) {
    await assertUnique({ email: changes.email ?? current.email, mobile: changes.mobile ?? current.mobile, cnic: changes.cnic ?? current.cnic, excludeVendorId: vendorId });
  }
  const statusChanged = changes.status !== undefined && changes.status !== current.status;
  if (changes.status === "active") {
    const otherChanges = { ...changes };
    delete otherChanges.status;
    await repository.update(vendorId, otherChanges);
    await repository.approve(vendorId, actorAdminId);
  } else {
    await repository.update(vendorId, changes);
  }
  if (statusChanged) await logoutAllDevices({ userType: "vendor", userId: vendorId });
  return getVendor(vendorId);
};
const resetVendorPassword = async (vendorId, password) => {
  await getVendor(vendorId);
  validatePasswordStrength(password);
  await repository.updatePasswordHash(vendorId, await hashPassword(password));
  await logoutAllDevices({ userType: "vendor", userId: vendorId });
};
const updateVendorStatus = (vendorId, status, actorAdminId) => updateVendor(vendorId, { status }, actorAdminId);
const deleteVendor = async (vendorId) => {
  await getVendor(vendorId);
  await repository.softDelete(vendorId);
  await logoutAllDevices({ userType: "vendor", userId: vendorId });
};
module.exports = { getVendor, listVendors, createVendor, updateVendor, updateVendorStatus, resetVendorPassword, deleteVendor };
