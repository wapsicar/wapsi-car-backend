"use strict";

const AppError = require("../utils/AppError");

const userScope = (req, res, next) => {
  if (!req.auth) {
    return next(new AppError(
      "Authentication is required",
      401,
      "UNAUTHORIZED"
    ));
  }

  if (req.auth.accountType !== "user") {
    return next(new AppError(
      "User access is required",
      403,
      "USER_SCOPE_REQUIRED"
    ));
  }

  req.userId = req.auth.id;
  req.scope = Object.freeze({
    accountType: "user",
    accountId: req.auth.id,
    userId: req.auth.id
  });

  return next();
};

module.exports = userScope;
module.exports.userScope = userScope;
