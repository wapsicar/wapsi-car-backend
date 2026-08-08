"use strict";

const express = require(
  "express"
);

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/

const adminAuthRoutes = require(
  "../modules/auth/routes/adminAuth.routes"
);
const { authenticate, requireAccountType } = require("../middlewares/authentication.middleware");

/*
|--------------------------------------------------------------------------
| Booking Modules
|--------------------------------------------------------------------------
*/

const adminBookingAssignmentRoutes = require(
  "../modules/bookings/routes/adminBookingAssignment.routes"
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

const bookingQueryRoutes = require(
  "../modules/bookings/routes/bookingQuery.routes"
);

/*
|--------------------------------------------------------------------------
| Vendor Wallet Modules
|--------------------------------------------------------------------------
*/

const walletRoutes = require(
  "../modules/vendor-wallets/routes/wallet.routes"
);

const commissionRoutes = require(
  "../modules/vendor-wallets/routes/commission.routes"
);

const adminCityRoutes = require(
  "../modules/cities/routes/adminCity.routes"
);

const adminVehicleTypeRoutes = require(
  "../modules/vehicle-types/routes/adminVehicleType.routes"
);

const adminServiceRoutes = require(
  "../modules/service-catalog/routes/adminService.routes"
);

const adminAirportRoutes = require(
  "../modules/airports/routes/adminAirport.routes"
);

const roleRoutes = require("../modules/roles/routes/role.routes");
const permissionRoutes = require("../modules/permissions/routes/permission.routes");
const adminManagementRoutes = require("../modules/admins/routes/admin.routes");
const adminUserRoutes = require("../modules/users/routes/adminUser.routes");
const adminVendorRoutes = require("../modules/vendors/routes/adminVendor.routes");
const adminVehicleRoutes = require("../modules/vehicles/routes/adminVehicle.routes");
const adminDriverRoutes = require("../modules/drivers/routes/adminDriver.routes");
const adminSettingRoutes = require("../modules/settings/routes/adminSetting.routes");
const activityLogRoutes = require("../modules/activity-logs/routes/activityLog.routes");
const commissionRuleRoutes = require("../modules/commissions/routes/commissionRule.routes");
const adminComplaintRoutes = require("../modules/complaints/routes/adminComplaint.routes");
const adminDashboardRoutes = require("../modules/dashboards/routes/adminDashboard.routes");
const adminReportRoutes = require("../modules/reports/routes/adminReport.routes");

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Admin Authentication
|--------------------------------------------------------------------------
*/

router.use(
  "/auth",
  adminAuthRoutes
);
router.use(authenticate, requireAccountType("admin"));

/*
|--------------------------------------------------------------------------
| Admin Booking Assignment
|--------------------------------------------------------------------------
*/

router.use(
  "/",
  adminBookingAssignmentRoutes
);

/*
|--------------------------------------------------------------------------
| Booking Query Operations
|--------------------------------------------------------------------------
*/

router.use(
  "/bookings",
  bookingQueryRoutes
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
| POST /api/admin/bookings/:bookingId/ride-start-otp/send
| POST /api/admin/bookings/:bookingId/ride-start-otp/verify
| POST /api/admin/bookings/:bookingId/ride-start-otp/resend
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
| Vendor Wallet Management
|--------------------------------------------------------------------------
|
| Base URL:
| /api/admin/wallets
|
*/

router.use(
  "/wallets",
  walletRoutes
);

/*
|--------------------------------------------------------------------------
| Commission Management
|--------------------------------------------------------------------------
|
| Base URL:
| /api/admin/commissions
|
*/

router.use(
  "/commissions",
  commissionRoutes
);

router.use(
  "/cities",
  adminCityRoutes
);

router.use(
  "/vehicle-types",
  adminVehicleTypeRoutes
);

router.use(
  "/services",
  adminServiceRoutes
);

router.use(
  "/airports",
  adminAirportRoutes
);

router.use("/roles", roleRoutes);
router.use("/permissions", permissionRoutes);
router.use("/admins", adminManagementRoutes);
router.use("/users", adminUserRoutes);
router.use("/vendors", adminVendorRoutes);
router.use("/vehicles", adminVehicleRoutes);
router.use("/drivers", adminDriverRoutes);
router.use("/settings", adminSettingRoutes);
router.use("/activity-logs", activityLogRoutes);
router.use("/commission-rules", commissionRuleRoutes);
router.use("/complaints", adminComplaintRoutes);
router.use("/dashboard", adminDashboardRoutes);
router.use("/reports", adminReportRoutes);

/*
|--------------------------------------------------------------------------
| Module Export
|--------------------------------------------------------------------------
*/

module.exports =
  router;
