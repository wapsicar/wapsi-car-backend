const express = require(
  "express"
);

const controller = require(
  "../controllers/bookingRideOtp.controller"
);

const {
  authenticate,
  requireAccountType
} = require(
  "../../../middlewares/authentication.middleware"
);

const {
  validate
} = require(
  "../../../middlewares/validate.middleware"
);
const { requireAdminPermission } = require("../../../middlewares/permission.middleware");

const {
  sendRideStartOtpSchema,
  verifyRideStartOtpSchema,
  resendRideStartOtpSchema
} = require(
  "../validations/bookingRideOtp.validation"
);

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Send Ride Start OTP
|--------------------------------------------------------------------------
*/

router.post(
  "/bookings/:bookingId/ride-start-otp/send",
  authenticate,
  requireAccountType(
    "admin",
    "vendor",
    "driver"
  ),
  requireAdminPermission("bookings", "edit"),
  validate(
    sendRideStartOtpSchema
  ),
  controller.sendRideStartOtp
);

/*
|--------------------------------------------------------------------------
| Verify Ride Start OTP
|--------------------------------------------------------------------------
*/

router.post(
  "/bookings/:bookingId/ride-start-otp/verify",
  authenticate,
  requireAccountType(
    "admin",
    "vendor",
    "driver"
  ),
  requireAdminPermission("bookings", "edit"),
  validate(
    verifyRideStartOtpSchema
  ),
  controller.verifyRideStartOtp
);

/*
|--------------------------------------------------------------------------
| Resend Ride Start OTP
|--------------------------------------------------------------------------
*/

router.post(
  "/bookings/:bookingId/ride-start-otp/resend",
  authenticate,
  requireAccountType(
    "admin",
    "vendor",
    "driver"
  ),
  requireAdminPermission("bookings", "edit"),
  validate(
    resendRideStartOtpSchema
  ),
  controller.resendRideStartOtp
);

module.exports =
  router;
