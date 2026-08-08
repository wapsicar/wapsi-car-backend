"use strict";

const AppError = require("../utils/AppError");

const adminScope = (req, res, next) => {
  if (!req.auth) {
    return next(new AppError(
      "Authentication is required",
      401,
      "UNAUTHORIZED"
    ));
  }

  if (req.auth.accountType !== "admin") {
    return next(new AppError(
      "Administrator access is required",
      403,
      "ADMIN_SCOPE_REQUIRED"
    ));
  }

  req.adminId = req.auth.id;
  req.scope = Object.freeze({
    accountType: "admin",
    accountId: req.auth.id,
    adminId: req.auth.id
  });

  return next();
};

module.exports = adminScope;
module.exports.adminScope = adminScope;
