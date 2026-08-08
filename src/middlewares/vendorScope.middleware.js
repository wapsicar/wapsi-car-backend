"use strict";

const AppError = require("../utils/AppError");

const resolveVendorId = (auth) => {
  if (auth?.accountType === "vendor") {
    return auth.id;
  }

  if (auth?.accountType === "driver") {
    return auth.vendorId;
  }

  return null;
};

const vendorScope = (req, res, next) => {
  if (!req.auth) {
    return next(new AppError(
      "Authentication is required",
      401,
      "UNAUTHORIZED"
    ));
  }

  if (!["vendor", "driver"].includes(req.auth.accountType)) {
    return next(new AppError(
      "Vendor access is required",
      403,
      "VENDOR_SCOPE_REQUIRED"
    ));
  }

  const vendorId = resolveVendorId(req.auth);

  if (!vendorId) {
    return next(new AppError(
      "Authenticated vendor scope is missing",
      403,
      "VENDOR_SCOPE_REQUIRED"
    ));
  }

  req.vendorId = vendorId;
  req.scope = Object.freeze({
    accountType: req.auth.accountType,
    accountId: req.auth.id,
    vendorId
  });

  return next();
};

module.exports = vendorScope;
module.exports.vendorScope = vendorScope;
module.exports.resolveVendorId = resolveVendorId;
