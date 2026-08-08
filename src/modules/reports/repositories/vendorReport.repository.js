"use strict";const bookings=require("../../bookings/repositories/bookingQuery.repository");module.exports={getRows:filters=>bookings.getVendorPerformanceSummary(filters)};
