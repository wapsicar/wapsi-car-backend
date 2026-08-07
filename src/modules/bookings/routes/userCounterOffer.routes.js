const express = require(
  "express"
);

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
  acceptCounterOfferSchema,
  rejectCounterOfferSchema
} = require(
  "../validations/vendorAcceptance.validation"
);

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| User Counter Offer Routes
|--------------------------------------------------------------------------
| Base mount:
|
| /api/v1/user
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| Accept Vendor Counter Offer
|--------------------------------------------------------------------------
| POST /api/v1/user/counter-offers/:counterOfferId/accept
|--------------------------------------------------------------------------
*/

router.post(
  "/counter-offers/:counterOfferId/accept",

  authenticate,

  requireAccountType(
    "user"
  ),

  validate(
    acceptCounterOfferSchema
  ),

  controller
    .acceptCounterOfferByUser
);

/*
|--------------------------------------------------------------------------
| Reject Vendor Counter Offer
|--------------------------------------------------------------------------
| POST /api/v1/user/counter-offers/:counterOfferId/reject
|--------------------------------------------------------------------------
*/

router.post(
  "/counter-offers/:counterOfferId/reject",

  authenticate,

  requireAccountType(
    "user"
  ),

  validate(
    rejectCounterOfferSchema
  ),

  controller
    .rejectCounterOfferByUser
);

/*
|--------------------------------------------------------------------------
| Module Export
|--------------------------------------------------------------------------
*/

module.exports =
  router;