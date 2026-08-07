const express = require("express");

const userAuthController = require("../controllers/userAuth.controller");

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
  userRegisterSchema,
  userLoginSchema,
  userSendOtpSchema,
  userVerifyOtpSchema,
  userRefreshTokenSchema,
  userLogoutSchema,
  userLogoutAllSchema,
  userChangePasswordSchema,
  userResetPasswordSchema
} = require("../validations/userAuth.validation");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Public User Auth Routes
|--------------------------------------------------------------------------
*/

router.post(
  "/register",
  authRateLimiter,
  validate(userRegisterSchema),
  userAuthController.register
);

router.post(
  "/login",
  authRateLimiter,
  validate(userLoginSchema),
  userAuthController.login
);

router.post(
  "/send-otp",
  authRateLimiter,
  validate(userSendOtpSchema),
  userAuthController.sendOtp
);

router.post(
  "/verify-otp",
  authRateLimiter,
  validate(userVerifyOtpSchema),
  userAuthController.verifyOtp
);

router.post(
  "/refresh-token",
  authRateLimiter,
  validate(userRefreshTokenSchema),
  userAuthController.refreshToken
);

router.post(
  "/reset-password",
  authRateLimiter,
  validate(userResetPasswordSchema),
  userAuthController.resetPassword
);

/*
|--------------------------------------------------------------------------
| Protected User Auth Routes
|--------------------------------------------------------------------------
*/

router.get(
  "/me",
  authenticate,
  requireAccountType("user"),
  userAuthController.getCurrentUser
);

router.post(
  "/logout",
  authenticate,
  requireAccountType("user"),
  validate(userLogoutSchema),
  userAuthController.logout
);

router.post(
  "/logout-all",
  authenticate,
  requireAccountType("user"),
  validate(userLogoutAllSchema),
  userAuthController.logoutAll
);

router.post(
  "/change-password",
  authenticate,
  requireAccountType("user"),
  validate(userChangePasswordSchema),
  userAuthController.changePassword
);

module.exports = router;