"use strict";

const express = require(
  "express"
);

const controller = require(
  "../controllers/bookingStatus.controller"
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

const {
  markDriverOnTheWaySchema,
  markDriverArrivedSchema,
  markRideCompletedSchema,
  getBookingStatusTimelineSchema
} = require(
  "../validations/bookingStatus.validation"
);

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Driver On the Way
|--------------------------------------------------------------------------
*/

router.patch(
  "/bookings/:bookingId/driver-on-the-way",
  authenticate,
  requireAccountType(
    "admin",
    "vendor",
    "driver"
  ),
  validate(
    markDriverOnTheWaySchema
  ),
  controller.markDriverOnTheWay
);

/*
|--------------------------------------------------------------------------
| Driver Arrived
|--------------------------------------------------------------------------
*/

router.patch(
  "/bookings/:bookingId/driver-arrived",
  authenticate,
  requireAccountType(
    "admin",
    "vendor",
    "driver"
  ),
  validate(
    markDriverArrivedSchema
  ),
  controller.markDriverArrived
);

/*
|--------------------------------------------------------------------------
| Ride Started
|--------------------------------------------------------------------------
|
| Direct ride-start route intentionally removed.
|
| Ride can now start only through:
|
| POST /bookings/:bookingId/ride-start-otp/verify
|
| Successful OTP verification calls bookingStatusService.markRideStarted()
| internally.
|
*/

/*
|--------------------------------------------------------------------------
| Ride Completed
|--------------------------------------------------------------------------
*/

router.patch(
  "/bookings/:bookingId/ride-completed",
  authenticate,
  requireAccountType(
    "admin",
    "vendor",
    "driver"
  ),
  validate(
    markRideCompletedSchema
  ),
  controller.markRideCompleted
);

/*
|--------------------------------------------------------------------------
| Booking Status Timeline
|--------------------------------------------------------------------------
*/

router.get(
  "/bookings/:bookingId/status-timeline",
  authenticate,
  requireAccountType(
    "admin",
    "vendor",
    "driver"
  ),
  validate(
    getBookingStatusTimelineSchema
  ),
  controller.getBookingStatusTimeline
);

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports =
  router;
