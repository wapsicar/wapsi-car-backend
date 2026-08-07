"use strict";

const express = require(
  "express"
);

const controller = require(
  "../controllers/userBooking.controller"
);

const validation = require(
  "../validations/bookingCreation.validation"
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

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/

router.use(
  authenticate,
  requireAccountType("user")
);

/*
|--------------------------------------------------------------------------
| User Booking Creation Routes
|--------------------------------------------------------------------------
| Base URL:
| /api/v1/user/bookings
|--------------------------------------------------------------------------
*/

router.post(
  "/hourly-rental",
  validate(
    validation
      .createHourlyRentalBookingSchema
  ),
  controller
    .createHourlyRentalBooking
);

router.post(
  "/airport",
  validate(
    validation
      .createAirportBookingSchema
  ),
  controller
    .createAirportBooking
);

router.post(
  "/city-to-city",
  validate(
    validation
      .createCityToCityBookingSchema
  ),
  controller
    .createCityToCityBooking
);

module.exports =
  router;
