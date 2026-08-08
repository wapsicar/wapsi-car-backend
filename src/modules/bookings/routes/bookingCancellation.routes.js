const express = require(
  "express"
);

const controller = require(
  "../controllers/bookingCancellation.controller"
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
  cancelBookingSchema
} = require(
  "../validations/bookingCancellation.validation"
);

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Cancel Booking
|--------------------------------------------------------------------------
|
| Parent router base examples:
|
| /api/v1/admin
| /api/v1/vendor
| /api/v1/driver
| /api/v1/user
|
| Endpoint:
|
| POST /bookings/:bookingId/cancel
|--------------------------------------------------------------------------
*/

router.post(
  "/bookings/:bookingId/cancel",
  authenticate,
  requireAccountType(
    "admin",
    "vendor",
    "driver",
    "user"
  ),
  requireAdminPermission("bookings", "edit"),
  validate(
    cancelBookingSchema
  ),
  controller.cancelBooking
);

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports =
  router;
