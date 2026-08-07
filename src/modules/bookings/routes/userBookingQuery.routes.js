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
| User Booking Query Routes
|--------------------------------------------------------------------------
| Base mount:
| /api/v1/user/bookings
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| User Booking Lists
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  validate(
    validation.userBookingListSchema
  ),
  controller.getUserBookings
);

router.get(
  "/active",
  validate(
    validation.userBookingListSchema
  ),
  controller.getUserActiveBookings
);

router.get(
  "/completed",
  validate(
    validation.userBookingListSchema
  ),
  controller.getUserCompletedBookings
);

router.get(
  "/cancelled",
  validate(
    validation.userBookingListSchema
  ),
  controller.getUserCancelledBookings
);

router.get(
  "/expired",
  validate(
    validation.userBookingListSchema
  ),
  controller.getUserExpiredBookings
);

/*
|--------------------------------------------------------------------------
| User Current Booking
|--------------------------------------------------------------------------
*/

router.get(
  "/current",
  validate(
    validation.userBookingListSchema
  ),
  controller.getCurrentUserBooking
);

/*
|--------------------------------------------------------------------------
| User Booking Counts and Summaries
|--------------------------------------------------------------------------
*/

router.get(
  "/count",
  validate(
    validation.userBookingListSchema
  ),
  controller.countUserBookings
);

router.get(
  "/summary",
  validate(
    validation.userBookingListSchema
  ),
  controller.getUserBookingSummary
);

router.get(
  "/summary/services",
  validate(
    validation.userBookingListSchema
  ),
  controller.getUserServiceSummary
);

/*
|--------------------------------------------------------------------------
| User Booking Lookup
|--------------------------------------------------------------------------
| Static routes must remain above dynamic routes.
|--------------------------------------------------------------------------
*/

router.get(
  "/number/:bookingNumber",
  validate(
    validation.bookingNumberDetailsSchema
  ),
  controller.getUserBookingByNumber
);

router.get(
  "/:bookingId",
  validate(
    validation.bookingDetailsSchema
  ),
  controller.getUserBookingById
);

/*
|--------------------------------------------------------------------------
| Module Export
|--------------------------------------------------------------------------
*/

module.exports =
  router;
