"use strict";

const express = require(
  "express"
);

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/

const vendorAuthRoutes = require(
  "../modules/auth/routes/vendorAuth.routes"
);
const { authenticate, requireAccountType } = require("../middlewares/authentication.middleware");

/*
|--------------------------------------------------------------------------
| Booking Modules
|--------------------------------------------------------------------------
*/

const vendorAcceptanceRoutes = require(
  "../modules/bookings/routes/vendorAcceptance.routes"
);

const bookingAssignmentRoutes = require(
  "../modules/bookings/routes/bookingAssignment.routes"
);

const vendorBookingQueryRoutes = require(
  "../modules/bookings/routes/vendorBookingQuery.routes"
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

const vendorProfileRoutes = require("../modules/vendors/routes/vendorProfile.routes");
const vendorVehicleRoutes = require("../modules/vehicles/routes/vendorVehicle.routes");
const vendorDriverRoutes = require("../modules/drivers/routes/vendorDriver.routes");
const vendorWalletRoutes = require("../modules/vendor-wallets/routes/vendorWallet.routes");
const vendorNotificationRoutes = require("../modules/notifications/routes/vendorNotification.routes");
const ratingRoutes = require("../modules/ratings/routes/rating.routes");
const vendorDashboardRoutes = require("../modules/dashboards/routes/vendorDashboard.routes");
const vendorReportRoutes = require("../modules/reports/routes/vendorReport.routes");

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Vendor Authentication
|--------------------------------------------------------------------------
*/

router.use(
  "/auth",
  vendorAuthRoutes
);
router.use(authenticate, requireAccountType("vendor"));

router.use("/", vendorProfileRoutes);
router.use("/vehicles", vendorVehicleRoutes);
router.use("/drivers", vendorDriverRoutes);
router.use("/wallet", vendorWalletRoutes);
router.use("/notifications", vendorNotificationRoutes);
router.use("/ratings", ratingRoutes);
router.use("/dashboard", vendorDashboardRoutes);
router.use("/reports", vendorReportRoutes);

/*
|--------------------------------------------------------------------------
| Vendor Booking Acceptance
|--------------------------------------------------------------------------
*/

router.use(
  "/",
  vendorAcceptanceRoutes
);

/*
|--------------------------------------------------------------------------
| Vendor Booking Assignment
|--------------------------------------------------------------------------
*/

router.use(
  "/",
  bookingAssignmentRoutes
);

/*
|--------------------------------------------------------------------------
| Vendor Booking Query
|--------------------------------------------------------------------------
*/

router.use(
  "/bookings",
  vendorBookingQueryRoutes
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
| POST /api/vendor/bookings/:bookingId/ride-start-otp/send
| POST /api/vendor/bookings/:bookingId/ride-start-otp/verify
| POST /api/vendor/bookings/:bookingId/ride-start-otp/resend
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

/*
|--------------------------------------------------------------------------
| Module Export
|--------------------------------------------------------------------------
*/

module.exports =
  router;
