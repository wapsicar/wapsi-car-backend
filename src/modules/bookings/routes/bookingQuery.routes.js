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
const { authenticate, requireAccountType } = require("../../../middlewares/authentication.middleware");
const { requireViewPermission } = require("../../../middlewares/permission.middleware");

const router = express.Router();
router.use(authenticate, requireAccountType("admin"), requireViewPermission("bookings"));

/*
|--------------------------------------------------------------------------
| Admin
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  validate(validation.adminBookingListSchema),
  controller.getAdminBookings
);

router.get(
  "/count",
  validate(validation.adminBookingListSchema),
  controller.countAdminBookings
);

router.get(
  "/dashboard",
  validate(validation.dashboardQuerySchema),
  controller.getDashboardOverview
);

router.get(
  "/summary/status",
  validate(validation.reportQuerySchema),
  controller.getStatusSummary
);

router.get(
  "/summary/service",
  validate(validation.reportQuerySchema),
  controller.getServiceWiseSummary
);

router.get(
  "/summary/city",
  validate(validation.reportQuerySchema),
  controller.getCityWiseSummary
);

router.get(
  "/summary/route",
  validate(validation.reportQuerySchema),
  controller.getRouteWiseSummary
);

router.get(
  "/summary/vendor",
  validate(validation.reportQuerySchema),
  controller.getVendorPerformanceSummary
);

router.get(
  "/trend/daily",
  validate(validation.reportQuerySchema),
  controller.getDailyBookingTrend
);

router.get(
  "/trend/monthly",
  validate(validation.reportQuerySchema),
  controller.getMonthlyBookingTrend
);

router.get(
  "/financial",
  validate(validation.reportQuerySchema),
  controller.getFinancialSummary
);

router.get(
  "/recent",
  validate(validation.reportQuerySchema),
  controller.getRecentBookings
);

router.get(
  "/searching",
  validate(validation.reportQuerySchema),
  controller.getSearchingBookings
);

router.get(
  "/unassigned",
  validate(validation.reportQuerySchema),
  controller.getUnassignedBookings
);

router.get(
  "/active",
  validate(validation.reportQuerySchema),
  controller.getActiveRideBookings
);

router.get(
  "/completed",
  validate(validation.reportQuerySchema),
  controller.getCompletedBookings
);

router.get(
  "/cancelled",
  validate(validation.reportQuerySchema),
  controller.getCancelledBookings
);

router.get(
  "/expired",
  validate(validation.reportQuerySchema),
  controller.getExpiredBookings
);

router.get(
  "/export",
  validate(validation.exportQuerySchema),
  controller.getBookingExportRows
);

router.get(
  "/export/compact",
  validate(validation.exportQuerySchema),
  controller.getCompactBookingExportRows
);

router.get(
  "/:bookingId/timeline",
  validate(validation.bookingAuditSchema),
  controller.getBookingTimeline
);

router.get(
  "/:bookingId/vendor-responses",
  validate(validation.bookingAuditSchema),
  controller.getBookingVendorResponses
);

router.get(
  "/:bookingId/assignment-history",
  validate(validation.bookingAuditSchema),
  controller.getBookingAssignmentHistory
);

router.get(
  "/:bookingId/audit",
  validate(validation.bookingAuditSchema),
  controller.getFullBookingAudit
);

router.get(
  "/:bookingId",
  validate(validation.bookingDetailsSchema),
  controller.getAdminBookingById
);

module.exports = router;
