const express = require("express");

const driverAuthController = require(
  "../controllers/driverAuth.controller"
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
  driverLoginSchema,
  driverRefreshTokenSchema,
  driverLogoutSchema,
  driverLogoutAllSchema,
  driverChangePasswordSchema,
  driverAvailabilityStatusSchema
} = require("../validations/driverAuth.validation");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Public Driver Auth Routes
|--------------------------------------------------------------------------
*/

router.post(
  "/login",
  authRateLimiter,
  validate(driverLoginSchema),
  driverAuthController.login
);

router.post(
  "/refresh-token",
  authRateLimiter,
  validate(driverRefreshTokenSchema),
  driverAuthController.refreshToken
);

/*
|--------------------------------------------------------------------------
| Protected Driver Auth Routes
|--------------------------------------------------------------------------
*/

router.get(
  "/me",
  authenticate,
  requireAccountType("driver"),
  driverAuthController.getCurrentDriver
);

router.patch(
  "/availability",
  authenticate,
  requireAccountType("driver"),
  validate(driverAvailabilityStatusSchema),
  driverAuthController.updateAvailability
);

router.post(
  "/logout",
  authenticate,
  requireAccountType("driver"),
  validate(driverLogoutSchema),
  driverAuthController.logout
);

router.post(
  "/logout-all",
  authenticate,
  requireAccountType("driver"),
  validate(driverLogoutAllSchema),
  driverAuthController.logoutAll
);

router.post(
  "/change-password",
  authenticate,
  requireAccountType("driver"),
  validate(driverChangePasswordSchema),
  driverAuthController.changePassword
);

module.exports = router;