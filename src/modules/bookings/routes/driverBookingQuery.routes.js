"use strict";

const express = require(
  "express"
);

const controller = require(
  "../controllers/bookingQuery.controller"
);

const validation = require(
  "../validations/bookingQuery.validation"
);

const {
  validate
} = require(
  "../../../middlewares/validate.middleware"
);

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Driver Booking Lists
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  validate(
    validation.driverBookingListSchema
  ),
  controller.getDriverBookings
);

router.get(
  "/active",
  validate(
    validation.driverBookingListSchema
  ),
  controller.getDriverActiveBookings
);

router.get(
  "/upcoming",
  validate(
    validation.driverBookingListSchema
  ),
  controller.getDriverUpcomingBookings
);

router.get(
  "/in-progress",
  validate(
    validation.driverBookingListSchema
  ),
  controller.getDriverInProgressBookings
);

router.get(
  "/completed",
  validate(
    validation.driverBookingListSchema
  ),
  controller.getDriverCompletedBookings
);

router.get(
  "/cancelled",
  validate(
    validation.driverBookingListSchema
  ),
  controller.getDriverCancelledBookings
);

/*
|--------------------------------------------------------------------------
| Current Booking
|--------------------------------------------------------------------------
*/

router.get(
  "/current",
  validate(
    validation.driverBookingListSchema
  ),
  controller.getCurrentDriverBooking
);

/*
|--------------------------------------------------------------------------
| Summary
|--------------------------------------------------------------------------
*/

router.get(
  "/count",
  validate(
    validation.driverBookingListSchema
  ),
  controller.countDriverBookings
);

router.get(
  "/summary",
  validate(
    validation.driverBookingListSchema
  ),
  controller.getDriverBookingSummary
);

router.get(
  "/summary/services",
  validate(
    validation.driverBookingListSchema
  ),
  controller.getDriverServiceSummary
);

router.get(
  "/summary/daily",
  validate(
    validation.driverBookingListSchema
  ),
  controller.getDriverDailySummary
);

/*
|--------------------------------------------------------------------------
| Booking Lookup
|--------------------------------------------------------------------------
*/

router.get(
  "/number/:bookingNumber",
  validate(
    validation.bookingNumberDetailsSchema
  ),
  controller.getDriverBookingByNumber
);

router.get(
  "/:bookingId",
  validate(
    validation.bookingDetailsSchema
  ),
  controller.getDriverBookingById
);

module.exports =
  router;