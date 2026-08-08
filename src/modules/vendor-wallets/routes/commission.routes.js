"use strict";

const express = require(
  "express"
);

const router =
  express.Router();

const commissionController = require(
  "../controllers/commission.controller"
);

const commissionValidation = require(
  "../validations/commission.validation"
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
const permissions = require("../../../middlewares/permission.middleware");

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/

router.use(
  authenticate
);
router.use(requireAccountType("admin"));

/*
|--------------------------------------------------------------------------
| Calculate Commission Preview
|--------------------------------------------------------------------------
|
| POST /commissions/calculate
|
| Wallet debit nahi hota.
|
*/

router.post(
  "/calculate",

  permissions.requireViewPermission("commissions"),

  requireAccountType(
    "admin",
    "vendor"
  ),

  validate(
    commissionValidation
      .calculateCommissionSchema,
    "body"
  ),

  commissionController
    .calculateCommission
);

/*
|--------------------------------------------------------------------------
| Get Applicable Commission Rule
|--------------------------------------------------------------------------
|
| GET /commissions/applicable-rule
|
| Query:
| - vendorId
| - serviceId
| - vehicleTypeId
|
*/

router.get(
  "/applicable-rule",

  permissions.requireViewPermission("commissions"),

  requireAccountType(
    "admin",
    "vendor"
  ),

  validate(
    commissionValidation
      .applicableCommissionRuleQuerySchema,
    "query"
  ),

  commissionController
    .getApplicableCommissionRule
);

/*
|--------------------------------------------------------------------------
| Get Booking Commission Preview
|--------------------------------------------------------------------------
|
| POST /commissions/booking-preview
|
| Wallet debit nahi hota.
|
*/

router.post(
  "/booking-preview",

  permissions.requireViewPermission("commissions"),

  requireAccountType(
    "admin",
    "vendor"
  ),

  validate(
    commissionValidation
      .bookingCommissionSchema,
    "body"
  ),

  commissionController
    .getBookingCommission
);

/*
|--------------------------------------------------------------------------
| Deduct Commission and Confirm Booking Assignment
|--------------------------------------------------------------------------
|
| POST /commissions/bookings/:bookingId/deduct
|
| Driver acceptance flow mein:
|
| 1. Booking lock
| 2. Applicable commission resolve
| 3. Vendor wallet validate
| 4. Commission deduct
| 5. Wallet transaction create
| 6. Booking assignment confirm
|
*/

router.post(
  "/bookings/:bookingId/deduct",

  permissions.requireEditPermission("commissions"),

  requireAccountType(
    "driver",
    "admin"
  ),

  validate(
    commissionValidation
      .deductCommissionParamsSchema,
    "params"
  ),

  validate(
    commissionValidation
      .deductCommissionSchema,
    "body"
  ),

  commissionController
    .deductCommission
);

/*
|--------------------------------------------------------------------------
| Module Export
|--------------------------------------------------------------------------
*/

module.exports =
  router;
