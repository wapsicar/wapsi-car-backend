"use strict";

const express = require(
  "express"
);

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/

const driverAuthRoutes = require(
  "../modules/auth/routes/driverAuth.routes"
);
const { authenticate, requireAccountType } = require("../middlewares/authentication.middleware");

/*
|--------------------------------------------------------------------------
| Booking Modules
|--------------------------------------------------------------------------
*/

const driverBookingQueryRoutes = require(
  "../modules/bookings/routes/driverBookingQuery.routes"
);

const bookingStatusRoutes = require(
  "../modules/bookings/routes/bookingStatus.routes"
);

const bookingRideOtpRoutes = require(
  "../modules/bookings/routes/bookingRideOtp.routes"
);

const bookingCancellationRoutes = require(
  "../modules/bookings/routes/bookingCancellation.routes"
);
const ratingRoutes = require("../modules/ratings/routes/rating.routes");

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Driver Authentication
|--------------------------------------------------------------------------
*/

router.use(
  "/auth",
  driverAuthRoutes
);
router.use(authenticate, requireAccountType("driver"));

/*
|--------------------------------------------------------------------------
| Driver Booking Query
|--------------------------------------------------------------------------
*/

router.use(
  "/bookings",
  driverBookingQueryRoutes
);

/*
|--------------------------------------------------------------------------
| Booking Status Operations
|--------------------------------------------------------------------------
*/

router.use(
  "/",
  bookingStatusRoutes
);

/*
|--------------------------------------------------------------------------
| Booking Ride Start OTP Operations
|--------------------------------------------------------------------------
|
| Endpoints:
|
| POST /api/driver/bookings/:bookingId/ride-start-otp/send
| POST /api/driver/bookings/:bookingId/ride-start-otp/verify
| POST /api/driver/bookings/:bookingId/ride-start-otp/resend
|
*/

router.use(
  "/",
  bookingRideOtpRoutes
);

/*
|--------------------------------------------------------------------------
| Booking Cancellation Operations
|--------------------------------------------------------------------------
*/

router.use(
  "/",
  bookingCancellationRoutes
);

router.use("/ratings", ratingRoutes);

/*
|--------------------------------------------------------------------------
| Module Export
|--------------------------------------------------------------------------
*/

module.exports =
  router;
