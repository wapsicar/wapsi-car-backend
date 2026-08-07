const express = require("express");

const vendorAuthController = require(
  "../controllers/vendorAuth.controller"
);

const {
  authenticate,
  requireAccountType
} = require("../../../middlewares/authentication.middleware");

const {
  validate
} = require("../../../middlewares/validate.middleware");

const {
  authRateLimiter
} = require("../../../config/rateLimit");

const {
  vendorLoginSchema,
  vendorRefreshTokenSchema,
  vendorLogoutSchema,
  vendorLogoutAllSchema,
  vendorChangePasswordSchema
} = require("../validations/vendorAuth.validation");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Public Vendor Auth Routes
|--------------------------------------------------------------------------
*/

router.post(
  "/login",
  authRateLimiter,
  validate(vendorLoginSchema),
  vendorAuthController.login
);

router.post(
  "/refresh-token",
  authRateLimiter,
  validate(vendorRefreshTokenSchema),
  vendorAuthController.refreshToken
);

/*
|--------------------------------------------------------------------------
| Protected Vendor Auth Routes
|--------------------------------------------------------------------------
*/

router.get(
  "/me",
  authenticate,
  requireAccountType("vendor"),
  vendorAuthController.getCurrentVendor
);

router.post(
  "/logout",
  authenticate,
  requireAccountType("vendor"),
  validate(vendorLogoutSchema),
  vendorAuthController.logout
);

router.post(
  "/logout-all",
  authenticate,
  requireAccountType("vendor"),
  validate(vendorLogoutAllSchema),
  vendorAuthController.logoutAll
);

router.post(
  "/change-password",
  authenticate,
  requireAccountType("vendor"),
  validate(vendorChangePasswordSchema),
  vendorAuthController.changePassword
);

module.exports = router;