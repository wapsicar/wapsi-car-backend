const express = require("express");

const adminAuthController = require("../controllers/adminAuth.controller");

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
  adminLoginSchema,
  adminRefreshTokenSchema,
  adminLogoutSchema,
  adminLogoutAllSchema,
  adminChangePasswordSchema
} = require("../validations/adminAuth.validation");

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Public Admin Auth Routes
|--------------------------------------------------------------------------
*/

router.post(
  "/login",
  authRateLimiter,
  validate(adminLoginSchema),
  adminAuthController.login
);

router.post(
  "/refresh-token",
  authRateLimiter,
  validate(adminRefreshTokenSchema),
  adminAuthController.refreshToken
);

/*
|--------------------------------------------------------------------------
| Protected Admin Auth Routes
|--------------------------------------------------------------------------
*/

router.get(
  "/me",
  authenticate,
  requireAccountType("admin"),
  adminAuthController.getCurrentAdmin
);

router.post(
  "/logout",
  authenticate,
  requireAccountType("admin"),
  validate(adminLogoutSchema),
  adminAuthController.logout
);

router.post(
  "/logout-all",
  authenticate,
  requireAccountType("admin"),
  validate(adminLogoutAllSchema),
  adminAuthController.logoutAll
);

router.post(
  "/change-password",
  authenticate,
  requireAccountType("admin"),
  validate(adminChangePasswordSchema),
  adminAuthController.changePassword
);

module.exports = router;