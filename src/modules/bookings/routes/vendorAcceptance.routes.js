const express = require("express");

const controller = require(
  "../controllers/vendorAcceptance.controller"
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

const {
  acceptBookingSchema,
  rejectBookingSchema,
  createCounterOfferSchema
} = require(
  "../validations/vendorAcceptance.validation"
);

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Vendor Accept Booking
|--------------------------------------------------------------------------
*/

router.post(
  "/bookings/:bookingId/accept",
  authenticate,
  requireAccountType("vendor"),
  validate(acceptBookingSchema),
  controller.acceptBooking
);

/*
|--------------------------------------------------------------------------
| Vendor Reject Booking
|--------------------------------------------------------------------------
*/

router.post(
  "/bookings/:bookingId/reject",
  authenticate,
  requireAccountType("vendor"),
  validate(rejectBookingSchema),
  controller.rejectBooking
);

/*
|--------------------------------------------------------------------------
| Vendor Create Counter Offer
|--------------------------------------------------------------------------
*/

router.post(
  "/bookings/:bookingId/counter-offer",
  authenticate,
  requireAccountType("vendor"),
  validate(createCounterOfferSchema),
  controller.createCounterOffer
);

module.exports = router;