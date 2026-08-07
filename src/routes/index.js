"use strict";

const express = require(
  "express"
);

const adminRoutes = require(
  "./admin.routes"
);

const vendorRoutes = require(
  "./vendor.routes"
);

const driverRoutes = require(
  "./driver.routes"
);

const userRoutes = require(
  "./user.routes"
);

const bookingRideOtpRoutes = require(
  "../modules/bookings/routes/bookingRideOtp.routes"
);

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| API Root
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  (
    req,
    res
  ) => {
    return res.status(
      200
    ).json({
      success: true,

      message:
        "Wapsi Car API is running",

      data: {
        service:
          "Wapsi Car Multi-Vendor Backend",

        version:
          "1.0.0",

        environment:
          process.env.NODE_ENV ||
          "development",

        timestamp:
          new Date()
            .toISOString()
      },

      meta:
        null
    });
  }
);

/*
|--------------------------------------------------------------------------
| Health Check
|--------------------------------------------------------------------------
*/

router.get(
  "/health",
  (
    req,
    res
  ) => {
    return res.status(
      200
    ).json({
      success: true,

      message:
        "Backend service is healthy",

      data: {
        status:
          "healthy",

        uptime_seconds:
          Math.floor(
            process.uptime()
          ),

        timestamp:
          new Date()
            .toISOString()
      },

      meta:
        null
    });
  }
);

/*
|--------------------------------------------------------------------------
| Account Routes
|--------------------------------------------------------------------------
*/

router.use(
  "/admin",
  adminRoutes
);

router.use(
  "/vendor",
  vendorRoutes
);

router.use(
  "/driver",
  driverRoutes
);

router.use(
  "/user",
  userRoutes
);

/*
|--------------------------------------------------------------------------
| Ride Start OTP Routes
|--------------------------------------------------------------------------
|
| bookingRideOtp.routes.js already contains:
| /bookings/:bookingId/ride-start-otp/*
|
| Mounting it under each authenticated account prefix exposes:
|
| /api/admin/bookings/:bookingId/ride-start-otp/*
| /api/vendor/bookings/:bookingId/ride-start-otp/*
| /api/driver/bookings/:bookingId/ride-start-otp/*
|
*/

router.use(
  "/admin",
  bookingRideOtpRoutes
);

router.use(
  "/vendor",
  bookingRideOtpRoutes
);

router.use(
  "/driver",
  bookingRideOtpRoutes
);

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports =
  router;
