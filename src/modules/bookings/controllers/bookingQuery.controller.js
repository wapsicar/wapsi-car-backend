"use strict";

const bookingQueryService = require(
  "../services/bookingQuery.service"
);

/*
|--------------------------------------------------------------------------
| Booking Query Controller
|--------------------------------------------------------------------------
| Read-only booking endpoints for:
| - Admin
| - User
| - Vendor
| - Driver
| - Reports / dashboard / audit
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| Authenticated Entity Resolvers
|--------------------------------------------------------------------------
*/

const resolveUserId = (
  req
) =>
  req.user?.id ??
  req.user?.userId ??
  req.user?.user_id;

const resolveVendorId = (
  req
) =>
  req.user?.vendorId ??
  req.user?.vendor_id ??
  req.user?.id;

const resolveDriverId = (
  req
) =>
  req.user?.driverId ??
  req.user?.driver_id ??
  req.user?.id;

/*
|--------------------------------------------------------------------------
| Standard Responses
|--------------------------------------------------------------------------
*/

const sendSuccess = (
  res,
  {
    message,
    data = null,
    statusCode = 200
  }
) =>
  res
    .status(statusCode)
    .json({
      success: true,
      message,
      data
    });

const getBookingId = (
  req
) =>
  req.params?.bookingId ??
  req.params?.id ??
  req.body?.bookingId;

const getBookingNumber = (
  req
) =>
  req.params?.bookingNumber ??
  req.query?.bookingNumber ??
  req.body?.bookingNumber;

/*
|--------------------------------------------------------------------------
| Async Handler Factory
|--------------------------------------------------------------------------
*/

const createHandler = (
  handler
) =>
  async (
    req,
    res,
    next
  ) => {
    try {
      return await handler(
        req,
        res,
        next
      );
    } catch (error) {
      return next(error);
    }
  };

/*
|--------------------------------------------------------------------------
| Admin Booking Queries
|--------------------------------------------------------------------------
*/

const getAdminBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getAdminBookings(
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const countAdminBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const total =
        await bookingQueryService
          .countAdminBookings(
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Booking count retrieved successfully.",
          data: {
            total
          }
        }
      );
    }
  );

const getAdminBookingById =
  createHandler(
    async (
      req,
      res
    ) => {
      const booking =
        await bookingQueryService
          .getAdminBookingById(
            getBookingId(req),
            {
              includeDeleted:
                req.query
                  .include_deleted
            }
          );

      return sendSuccess(
        res,
        {
          message:
            "Booking details retrieved successfully.",
          data: booking
        }
      );
    }
  );

/*
|--------------------------------------------------------------------------
| User Booking Queries
|--------------------------------------------------------------------------
*/

const getUserBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getUserBookings(
            resolveUserId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Your bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getUserActiveBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getUserActiveBookings(
            resolveUserId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Active bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getUserCompletedBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getUserCompletedBookings(
            resolveUserId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Completed bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getUserCancelledBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getUserCancelledBookings(
            resolveUserId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Cancelled bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getUserExpiredBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getUserExpiredBookings(
            resolveUserId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Expired bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getCurrentUserBooking =
  createHandler(
    async (
      req,
      res
    ) => {
      const booking =
        await bookingQueryService
          .getCurrentUserBooking(
            resolveUserId(req)
          );

      return sendSuccess(
        res,
        {
          message:
            booking
              ? "Current booking retrieved successfully."
              : "No active booking found.",
          data: booking
        }
      );
    }
  );

const getUserBookingById =
  createHandler(
    async (
      req,
      res
    ) => {
      const booking =
        await bookingQueryService
          .getUserBookingById({
            bookingId:
              getBookingId(req),

            userId:
              resolveUserId(req)
          });

      return sendSuccess(
        res,
        {
          message:
            "Booking details retrieved successfully.",
          data: booking
        }
      );
    }
  );

const getUserBookingByNumber =
  createHandler(
    async (
      req,
      res
    ) => {
      const booking =
        await bookingQueryService
          .getUserBookingByNumber({
            bookingNumber:
              getBookingNumber(req),

            userId:
              resolveUserId(req)
          });

      return sendSuccess(
        res,
        {
          message:
            "Booking details retrieved successfully.",
          data: booking
        }
      );
    }
  );

const countUserBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const total =
        await bookingQueryService
          .countUserBookings(
            resolveUserId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Booking count retrieved successfully.",
          data: {
            total
          }
        }
      );
    }
  );

const getUserBookingSummary =
  createHandler(
    async (
      req,
      res
    ) => {
      const summary =
        await bookingQueryService
          .getUserBookingSummary(
            resolveUserId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Booking summary retrieved successfully.",
          data: summary
        }
      );
    }
  );

const getUserServiceSummary =
  createHandler(
    async (
      req,
      res
    ) => {
      const summary =
        await bookingQueryService
          .getUserServiceSummary(
            resolveUserId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Service summary retrieved successfully.",
          data: summary
        }
      );
    }
  );

/*
|--------------------------------------------------------------------------
| Vendor Booking Queries
|--------------------------------------------------------------------------
*/

const getVendorBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getVendorBookings(
            resolveVendorId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Vendor bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getVendorActiveBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getVendorActiveBookings(
            resolveVendorId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Active bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getVendorWaitingForDriverBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getVendorWaitingForDriverBookings(
            resolveVendorId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Waiting-for-driver bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getVendorConfirmedBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getVendorConfirmedBookings(
            resolveVendorId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Confirmed bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getVendorCompletedBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getVendorCompletedBookings(
            resolveVendorId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Completed bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getVendorCancelledBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getVendorCancelledBookings(
            resolveVendorId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Cancelled bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getCurrentVendorBooking =
  createHandler(
    async (
      req,
      res
    ) => {
      const booking =
        await bookingQueryService
          .getCurrentVendorBooking(
            resolveVendorId(req)
          );

      return sendSuccess(
        res,
        {
          message:
            booking
              ? "Current vendor booking retrieved successfully."
              : "No active vendor booking found.",
          data: booking
        }
      );
    }
  );

const getVendorBookingById =
  createHandler(
    async (
      req,
      res
    ) => {
      const booking =
        await bookingQueryService
          .getVendorBookingById({
            bookingId:
              getBookingId(req),

            vendorId:
              resolveVendorId(req)
          });

      return sendSuccess(
        res,
        {
          message:
            "Booking details retrieved successfully.",
          data: booking
        }
      );
    }
  );

const getVendorBookingByNumber =
  createHandler(
    async (
      req,
      res
    ) => {
      const booking =
        await bookingQueryService
          .getVendorBookingByNumber({
            bookingNumber:
              getBookingNumber(req),

            vendorId:
              resolveVendorId(req)
          });

      return sendSuccess(
        res,
        {
          message:
            "Booking details retrieved successfully.",
          data: booking
        }
      );
    }
  );

const countVendorBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const total =
        await bookingQueryService
          .countVendorBookings(
            resolveVendorId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Booking count retrieved successfully.",
          data: {
            total
          }
        }
      );
    }
  );

const getVendorBookingSummary =
  createHandler(
    async (
      req,
      res
    ) => {
      const summary =
        await bookingQueryService
          .getVendorBookingSummary(
            resolveVendorId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Vendor booking summary retrieved successfully.",
          data: summary
        }
      );
    }
  );

const getVendorServiceSummary =
  createHandler(
    async (
      req,
      res
    ) => {
      const summary =
        await bookingQueryService
          .getVendorServiceSummary(
            resolveVendorId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Vendor service summary retrieved successfully.",
          data: summary
        }
      );
    }
  );

const getVendorDriverSummary =
  createHandler(
    async (
      req,
      res
    ) => {
      const summary =
        await bookingQueryService
          .getVendorDriverSummary(
            resolveVendorId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Vendor driver summary retrieved successfully.",
          data: summary
        }
      );
    }
  );

const getVendorVehicleSummary =
  createHandler(
    async (
      req,
      res
    ) => {
      const summary =
        await bookingQueryService
          .getVendorVehicleSummary(
            resolveVendorId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Vendor vehicle summary retrieved successfully.",
          data: summary
        }
      );
    }
  );

/*
|--------------------------------------------------------------------------
| Driver Booking Queries
|--------------------------------------------------------------------------
*/

const getDriverBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getDriverBookings(
            resolveDriverId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Driver bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getDriverActiveBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getDriverActiveBookings(
            resolveDriverId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Active bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getDriverUpcomingBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getDriverUpcomingBookings(
            resolveDriverId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Upcoming bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getDriverInProgressBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getDriverInProgressBookings(
            resolveDriverId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "In-progress bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getDriverCompletedBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getDriverCompletedBookings(
            resolveDriverId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Completed bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getDriverCancelledBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const result =
        await bookingQueryService
          .getDriverCancelledBookings(
            resolveDriverId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Cancelled bookings retrieved successfully.",
          data: result
        }
      );
    }
  );

const getCurrentDriverBooking =
  createHandler(
    async (
      req,
      res
    ) => {
      const booking =
        await bookingQueryService
          .getCurrentDriverBooking(
            resolveDriverId(req)
          );

      return sendSuccess(
        res,
        {
          message:
            booking
              ? "Current driver booking retrieved successfully."
              : "No active driver booking found.",
          data: booking
        }
      );
    }
  );

const getDriverBookingById =
  createHandler(
    async (
      req,
      res
    ) => {
      const booking =
        await bookingQueryService
          .getDriverBookingById({
            bookingId:
              getBookingId(req),

            driverId:
              resolveDriverId(req)
          });

      return sendSuccess(
        res,
        {
          message:
            "Booking details retrieved successfully.",
          data: booking
        }
      );
    }
  );

const getDriverBookingByNumber =
  createHandler(
    async (
      req,
      res
    ) => {
      const booking =
        await bookingQueryService
          .getDriverBookingByNumber({
            bookingNumber:
              getBookingNumber(req),

            driverId:
              resolveDriverId(req)
          });

      return sendSuccess(
        res,
        {
          message:
            "Booking details retrieved successfully.",
          data: booking
        }
      );
    }
  );

const countDriverBookings =
  createHandler(
    async (
      req,
      res
    ) => {
      const total =
        await bookingQueryService
          .countDriverBookings(
            resolveDriverId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Booking count retrieved successfully.",
          data: {
            total
          }
        }
      );
    }
  );

const getDriverBookingSummary =
  createHandler(
    async (
      req,
      res
    ) => {
      const summary =
        await bookingQueryService
          .getDriverBookingSummary(
            resolveDriverId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Driver booking summary retrieved successfully.",
          data: summary
        }
      );
    }
  );

const getDriverServiceSummary =
  createHandler(
    async (
      req,
      res
    ) => {
      const summary =
        await bookingQueryService
          .getDriverServiceSummary(
            resolveDriverId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Driver service summary retrieved successfully.",
          data: summary
        }
      );
    }
  );

const getDriverDailySummary =
  createHandler(
    async (
      req,
      res
    ) => {
      const summary =
        await bookingQueryService
          .getDriverDailySummary(
            resolveDriverId(req),
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Driver daily summary retrieved successfully.",
          data: summary
        }
      );
    }
  );

/*
|--------------------------------------------------------------------------
| Admin Dashboard and Reports
|--------------------------------------------------------------------------
*/

const createAdminReportHandler = (
  serviceMethod,
  message
) =>
  createHandler(
    async (
      req,
      res
    ) => {
      const data =
        await bookingQueryService[
          serviceMethod
        ](
          req.query
        );

      return sendSuccess(
        res,
        {
          message,
          data
        }
      );
    }
  );

const getDashboardOverview =
  createAdminReportHandler(
    "getDashboardOverview",
    "Dashboard overview retrieved successfully."
  );

const getStatusSummary =
  createAdminReportHandler(
    "getStatusSummary",
    "Status summary retrieved successfully."
  );

const getServiceWiseSummary =
  createAdminReportHandler(
    "getServiceWiseSummary",
    "Service-wise summary retrieved successfully."
  );

const getCityWiseSummary =
  createAdminReportHandler(
    "getCityWiseSummary",
    "City-wise summary retrieved successfully."
  );

const getRouteWiseSummary =
  createAdminReportHandler(
    "getRouteWiseSummary",
    "Route-wise summary retrieved successfully."
  );

const getVendorPerformanceSummary =
  createAdminReportHandler(
    "getVendorPerformanceSummary",
    "Vendor performance summary retrieved successfully."
  );

const getDailyBookingTrend =
  createAdminReportHandler(
    "getDailyBookingTrend",
    "Daily booking trend retrieved successfully."
  );

const getMonthlyBookingTrend =
  createAdminReportHandler(
    "getMonthlyBookingTrend",
    "Monthly booking trend retrieved successfully."
  );

const getFinancialSummary =
  createAdminReportHandler(
    "getFinancialSummary",
    "Financial summary retrieved successfully."
  );

/*
|--------------------------------------------------------------------------
| Operational Lists
|--------------------------------------------------------------------------
*/

const getRecentBookings =
  createAdminReportHandler(
    "getRecentBookings",
    "Recent bookings retrieved successfully."
  );

const getSearchingBookings =
  createAdminReportHandler(
    "getSearchingBookings",
    "Searching bookings retrieved successfully."
  );

const getUnassignedBookings =
  createAdminReportHandler(
    "getUnassignedBookings",
    "Unassigned bookings retrieved successfully."
  );

const getActiveRideBookings =
  createAdminReportHandler(
    "getActiveRideBookings",
    "Active ride bookings retrieved successfully."
  );

const getCompletedBookings =
  createAdminReportHandler(
    "getCompletedBookings",
    "Completed bookings retrieved successfully."
  );

const getCancelledBookings =
  createAdminReportHandler(
    "getCancelledBookings",
    "Cancelled bookings retrieved successfully."
  );

const getExpiredBookings =
  createAdminReportHandler(
    "getExpiredBookings",
    "Expired bookings retrieved successfully."
  );

const getExpiryCandidates =
  createAdminReportHandler(
    "getExpiryCandidates",
    "Expiry candidates retrieved successfully."
  );

const getUrgentWaitingForDriverBookings =
  createAdminReportHandler(
    "getUrgentWaitingForDriverBookings",
    "Urgent waiting-for-driver bookings retrieved successfully."
  );

const getStaleActiveBookings =
  createAdminReportHandler(
    "getStaleActiveBookings",
    "Stale active bookings retrieved successfully."
  );

/*
|--------------------------------------------------------------------------
| Exports
|--------------------------------------------------------------------------
*/

const getBookingExportRows =
  createAdminReportHandler(
    "getBookingExportRows",
    "Booking export rows retrieved successfully."
  );

const getCompactBookingExportRows =
  createAdminReportHandler(
    "getCompactBookingExportRows",
    "Compact booking export rows retrieved successfully."
  );

const getBookingIdsForReport =
  createAdminReportHandler(
    "getBookingIdsForReport",
    "Booking IDs retrieved successfully."
  );

/*
|--------------------------------------------------------------------------
| Audit
|--------------------------------------------------------------------------
*/

const getBookingTimeline =
  createHandler(
    async (
      req,
      res
    ) => {
      const data =
        await bookingQueryService
          .getBookingTimeline(
            getBookingId(req)
          );

      return sendSuccess(
        res,
        {
          message:
            "Booking timeline retrieved successfully.",
          data
        }
      );
    }
  );

const getBookingVendorResponses =
  createHandler(
    async (
      req,
      res
    ) => {
      const data =
        await bookingQueryService
          .getBookingVendorResponses(
            getBookingId(req)
          );

      return sendSuccess(
        res,
        {
          message:
            "Booking vendor responses retrieved successfully.",
          data
        }
      );
    }
  );

const getBookingAssignmentHistory =
  createHandler(
    async (
      req,
      res
    ) => {
      const data =
        await bookingQueryService
          .getBookingAssignmentHistory(
            getBookingId(req)
          );

      return sendSuccess(
        res,
        {
          message:
            "Booking assignment history retrieved successfully.",
          data
        }
      );
    }
  );

const getFullBookingAudit =
  createHandler(
    async (
      req,
      res
    ) => {
      const data =
        await bookingQueryService
          .getFullBookingAudit(
            getBookingId(req)
          );

      return sendSuccess(
        res,
        {
          message:
            "Full booking audit retrieved successfully.",
          data
        }
      );
    }
  );

/*
|--------------------------------------------------------------------------
| Date Counts and Today Summary
|--------------------------------------------------------------------------
*/

const getBookingCountByDate =
  createHandler(
    async (
      req,
      res
    ) => {
      const data =
        await bookingQueryService
          .getBookingCountByDate(
            req.params?.date ??
            req.query?.date,
            req.query
          );

      return sendSuccess(
        res,
        {
          message:
            "Booking count by date retrieved successfully.",
          data
        }
      );
    }
  );

const getTodaySummary =
  createAdminReportHandler(
    "getTodaySummary",
    "Today's booking summary retrieved successfully."
  );

module.exports = {
  /*
  |--------------------------------------------------------------------------
  | Admin
  |--------------------------------------------------------------------------
  */

  getAdminBookings,
  countAdminBookings,
  getAdminBookingById,

  /*
  |--------------------------------------------------------------------------
  | User
  |--------------------------------------------------------------------------
  */

  getUserBookings,
  getUserActiveBookings,
  getUserCompletedBookings,
  getUserCancelledBookings,
  getUserExpiredBookings,
  getCurrentUserBooking,
  getUserBookingById,
  getUserBookingByNumber,
  countUserBookings,
  getUserBookingSummary,
  getUserServiceSummary,

  /*
  |--------------------------------------------------------------------------
  | Vendor
  |--------------------------------------------------------------------------
  */

  getVendorBookings,
  getVendorActiveBookings,
  getVendorWaitingForDriverBookings,
  getVendorConfirmedBookings,
  getVendorCompletedBookings,
  getVendorCancelledBookings,
  getCurrentVendorBooking,
  getVendorBookingById,
  getVendorBookingByNumber,
  countVendorBookings,
  getVendorBookingSummary,
  getVendorServiceSummary,
  getVendorDriverSummary,
  getVendorVehicleSummary,

  /*
  |--------------------------------------------------------------------------
  | Driver
  |--------------------------------------------------------------------------
  */

  getDriverBookings,
  getDriverActiveBookings,
  getDriverUpcomingBookings,
  getDriverInProgressBookings,
  getDriverCompletedBookings,
  getDriverCancelledBookings,
  getCurrentDriverBooking,
  getDriverBookingById,
  getDriverBookingByNumber,
  countDriverBookings,
  getDriverBookingSummary,
  getDriverServiceSummary,
  getDriverDailySummary,

  /*
  |--------------------------------------------------------------------------
  | Dashboard / Reports
  |--------------------------------------------------------------------------
  */

  getDashboardOverview,
  getStatusSummary,
  getServiceWiseSummary,
  getCityWiseSummary,
  getRouteWiseSummary,
  getVendorPerformanceSummary,
  getDailyBookingTrend,
  getMonthlyBookingTrend,
  getFinancialSummary,

  /*
  |--------------------------------------------------------------------------
  | Operations
  |--------------------------------------------------------------------------
  */

  getRecentBookings,
  getSearchingBookings,
  getUnassignedBookings,
  getActiveRideBookings,
  getCompletedBookings,
  getCancelledBookings,
  getExpiredBookings,
  getExpiryCandidates,
  getUrgentWaitingForDriverBookings,
  getStaleActiveBookings,

  /*
  |--------------------------------------------------------------------------
  | Exports
  |--------------------------------------------------------------------------
  */

  getBookingExportRows,
  getCompactBookingExportRows,
  getBookingIdsForReport,

  /*
  |--------------------------------------------------------------------------
  | Audit
  |--------------------------------------------------------------------------
  */

  getBookingTimeline,
  getBookingVendorResponses,
  getBookingAssignmentHistory,
  getFullBookingAudit,

  /*
  |--------------------------------------------------------------------------
  | Date Summary
  |--------------------------------------------------------------------------
  */

  getBookingCountByDate,
  getTodaySummary
};
