"use strict";

const express = require(
  "express"
);

const userAuthRoutes = require(
  "../modules/auth/routes/userAuth.routes"
);

const userBookingRoutes = require(
  "../modules/bookings/routes/userBooking.routes"
);

const userBookingQueryRoutes = require(
  "../modules/bookings/routes/userBookingQuery.routes"
);

const userCounterOfferRoutes = require(
  "../modules/bookings/routes/userCounterOffer.routes"
);

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/

router.use(
  "/auth",
  userAuthRoutes
);

/*
|--------------------------------------------------------------------------
| User Booking Creation
|--------------------------------------------------------------------------
| Keep creation routes before query routes so static POST endpoints are
| registered clearly under the same /bookings base path.
*/

router.use(
  "/bookings",
  userBookingRoutes
);

/*
|--------------------------------------------------------------------------
| User Booking Queries
|--------------------------------------------------------------------------
*/

router.use(
  "/bookings",
  userBookingQueryRoutes
);

/*
|--------------------------------------------------------------------------
| Counter Offers
|--------------------------------------------------------------------------
*/

router.use(
  "/",
  userCounterOfferRoutes
);

module.exports =
  router;
