const express = require(
  "express"
);

const userAuthRoutes =
  require(
    "../modules/auth/routes/userAuth.routes"
  );
const { authenticate, requireAccountType } = require("../middlewares/authentication.middleware");

const userCounterOfferRoutes =
  require(
    "../modules/bookings/routes/userCounterOffer.routes"
  );

const userBookingQueryRoutes =
  require(
    "../modules/bookings/routes/userBookingQuery.routes"
  );

const userBookingRoutes = require("../modules/bookings/routes/userBooking.routes");

const userProfileRoutes = require("../modules/users/routes/userProfile.routes");
const userNotificationRoutes = require("../modules/notifications/routes/userNotification.routes");
const userComplaintRoutes = require("../modules/complaints/routes/userComplaint.routes");
const ratingRoutes = require("../modules/ratings/routes/rating.routes");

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
router.use(authenticate, requireAccountType("user"));

router.use("/", userProfileRoutes);
router.use("/notifications", userNotificationRoutes);
router.use("/complaints", userComplaintRoutes);
router.use("/ratings", ratingRoutes);

/*
|--------------------------------------------------------------------------
| User Booking Queries
|--------------------------------------------------------------------------
*/

router.use(
  "/bookings",
  userBookingRoutes
);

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
