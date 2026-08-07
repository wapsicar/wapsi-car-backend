const express = require(
  "express"
);

const userAuthRoutes =
  require(
    "../modules/auth/routes/userAuth.routes"
  );

const userCounterOfferRoutes =
  require(
    "../modules/bookings/routes/userCounterOffer.routes"
  );

const userBookingQueryRoutes =
  require(
    "../modules/bookings/routes/userBookingQuery.routes"
  );

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Authentication
|--------------------------------------------------------------------------
*/

router.use(
  "/auth",
  userAuthRoutes
);

/*
|--------------------------------------------------------------------------
| User Booking Queries
|--------------------------------------------------------------------------
*/

router.use(
  "/bookings",
  userBookingQueryRoutes
);

/*
|--------------------------------------------------------------------------
| Counter Offers
|--------------------------------------------------------------------------
*/

router.use(
  "/",
  userCounterOfferRoutes
);

/*
|--------------------------------------------------------------------------
| Module Export
|--------------------------------------------------------------------------
*/

module.exports =
  router;