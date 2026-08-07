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
| Vendor Booking Query Routes
|--------------------------------------------------------------------------
| Base mount:
| /api/v1/vendor/bookings
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| Vendor Booking Lists
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  validate(
    validation.vendorBookingListSchema
  ),
  controller.getVendorBookings
);

router.get(
  "/active",
  validate(
    validation.vendorBookingListSchema
  ),
  controller.getVendorActiveBookings
);

router.get(
  "/waiting-for-driver",
  validate(
    validation.vendorBookingListSchema
  ),
  controller.getVendorWaitingForDriverBookings
);

router.get(
  "/confirmed",
  validate(
    validation.vendorBookingListSchema
  ),
  controller.getVendorConfirmedBookings
);

router.get(
  "/completed",
  validate(
    validation.vendorBookingListSchema
  ),
  controller.getVendorCompletedBookings
);

router.get(
  "/cancelled",
  validate(
    validation.vendorBookingListSchema
  ),
  controller.getVendorCancelledBookings
);

/*
|--------------------------------------------------------------------------
| Vendor Current Booking
|--------------------------------------------------------------------------
*/

router.get(
  "/current",
  validate(
    validation.vendorBookingListSchema
  ),
  controller.getCurrentVendorBooking
);

/*
|--------------------------------------------------------------------------
| Vendor Booking Counts and Summaries
|--------------------------------------------------------------------------
*/

router.get(
  "/count",
  validate(
    validation.vendorBookingListSchema
  ),
  controller.countVendorBookings
);

router.get(
  "/summary",
  validate(
    validation.vendorBookingListSchema
  ),
  controller.getVendorBookingSummary
);

router.get(
  "/summary/services",
  validate(
    validation.vendorBookingListSchema
  ),
  controller.getVendorServiceSummary
);

router.get(
  "/summary/drivers",
  validate(
    validation.vendorBookingListSchema
  ),
  controller.getVendorDriverSummary
);

router.get(
  "/summary/vehicles",
  validate(
    validation.vendorBookingListSchema
  ),
  controller.getVendorVehicleSummary
);

/*
|--------------------------------------------------------------------------
| Vendor Booking Lookup
|--------------------------------------------------------------------------
| Static routes must remain above dynamic routes.
|--------------------------------------------------------------------------
*/

router.get(
  "/number/:bookingNumber",
  validate(
    validation.bookingNumberDetailsSchema
  ),
  controller.getVendorBookingByNumber
);

router.get(
  "/:bookingId",
  validate(
    validation.bookingDetailsSchema
  ),
  controller.getVendorBookingById
);

/*
|--------------------------------------------------------------------------
| Module Export
|--------------------------------------------------------------------------
*/

module.exports =
  router;
