const vendorAcceptanceService = require(
  "../services/vendorAcceptance.service"
);

/*
|--------------------------------------------------------------------------
| Response Helpers
|--------------------------------------------------------------------------
*/

const sendSuccessResponse = (
  res,
  {
    statusCode = 200,
    message,
    data = null
  }
) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data
  });
};

/*
|--------------------------------------------------------------------------
| Resolve Authenticated Actor ID
|--------------------------------------------------------------------------
| Existing authentication middleware ke possible standard properties support
| kiye gaye hain. Controller client body se user/vendor identity accept nahi
| karta.
|--------------------------------------------------------------------------
*/

const resolveAuthenticatedId = (
  req,
  actorType
) => {
  const authenticatedUser =
    req.user ||
    req.auth ||
    req.admin ||
    null;

  if (!authenticatedUser) {
    return null;
  }

  if (actorType === "vendor") {
    return (
      authenticatedUser.vendor_id ||
      authenticatedUser.vendorId ||
      (
        authenticatedUser.role ===
          "vendor"
          ? authenticatedUser.id
          : null
      )
    );
  }

  if (actorType === "user") {
    return (
      authenticatedUser.user_id ||
      authenticatedUser.userId ||
      (
        authenticatedUser.role ===
          "user"
          ? authenticatedUser.id
          : null
      )
    );
  }

  return authenticatedUser.id || null;
};

/*
|--------------------------------------------------------------------------
| Require Authenticated Actor ID
|--------------------------------------------------------------------------
*/

const requireAuthenticatedId = (
  req,
  actorType
) => {
  const actorId =
    Number(
      resolveAuthenticatedId(
        req,
        actorType
      )
    );

  if (
    !Number.isInteger(actorId) ||
    actorId <= 0
  ) {
    const error =
      new Error(
        `Authenticated ${actorType} identity is not available`
      );

    error.statusCode = 401;
    error.errorCode =
      "AUTHENTICATED_ACTOR_NOT_FOUND";

    throw error;
  }

  return actorId;
};

/*
|--------------------------------------------------------------------------
| Accept Booking by Vendor
|--------------------------------------------------------------------------
| POST /vendor/bookings/:bookingId/accept
|--------------------------------------------------------------------------
*/

const acceptBooking = async (
  req,
  res,
  next
) => {
  try {
    const vendorId =
      requireAuthenticatedId(
        req,
        "vendor"
      );

    const result =
      await vendorAcceptanceService
        .acceptBooking({
          bookingId:
            req.params.bookingId,

          vendorId,

          finalFare:
            req.body?.finalFare ??
            req.body?.final_fare ??
            null,

          remarks:
            req.body?.remarks ??
            null
        });

    return sendSuccessResponse(
      res,
      {
        statusCode: 200,

        message:
          "Booking accepted successfully",

        data: result
      }
    );
  } catch (error) {
    return next(error);
  }
};

/*
|--------------------------------------------------------------------------
| Reject Booking by Vendor
|--------------------------------------------------------------------------
| POST /vendor/bookings/:bookingId/reject
|--------------------------------------------------------------------------
*/

const rejectBooking = async (
  req,
  res,
  next
) => {
  try {
    const vendorId =
      requireAuthenticatedId(
        req,
        "vendor"
      );

    const result =
      await vendorAcceptanceService
        .rejectBooking({
          bookingId:
            req.params.bookingId,

          vendorId,

          remarks:
            req.body?.remarks ??
            req.body?.reason ??
            null
        });

    return sendSuccessResponse(
      res,
      {
        statusCode: 200,

        message:
          "Booking request rejected successfully",

        data: result
      }
    );
  } catch (error) {
    return next(error);
  }
};

/*
|--------------------------------------------------------------------------
| Create Counter Offer by Vendor
|--------------------------------------------------------------------------
| POST /vendor/bookings/:bookingId/counter-offer
|--------------------------------------------------------------------------
*/

const createCounterOffer = async (
  req,
  res,
  next
) => {
  try {
    const vendorId =
      requireAuthenticatedId(
        req,
        "vendor"
      );

    const result =
      await vendorAcceptanceService
        .createCounterOffer({
          bookingId:
            req.params.bookingId,

          vendorId,

          counterFare:
            req.body?.counterFare ??
            req.body?.counter_fare ??
            req.body?.amount,

          remarks:
            req.body?.remarks ??
            null
        });

    return sendSuccessResponse(
      res,
      {
        statusCode: 201,

        message:
          "Counter offer created successfully",

        data: result
      }
    );
  } catch (error) {
    return next(error);
  }
};

/*
|--------------------------------------------------------------------------
| Accept Counter Offer by User
|--------------------------------------------------------------------------
| POST /user/counter-offers/:counterOfferId/accept
|--------------------------------------------------------------------------
*/

const acceptCounterOfferByUser =
  async (
    req,
    res,
    next
  ) => {
    try {
      const userId =
        requireAuthenticatedId(
          req,
          "user"
        );

      const result =
        await vendorAcceptanceService
          .acceptCounterOfferByUser({
            counterOfferId:
              req.params.counterOfferId,

            userId,

            remarks:
              req.body?.remarks ??
              null
          });

      return sendSuccessResponse(
        res,
        {
          statusCode: 200,

          message:
            "Counter offer accepted successfully",

          data: result
        }
      );
    } catch (error) {
      return next(error);
    }
  };

/*
|--------------------------------------------------------------------------
| Reject Counter Offer by User
|--------------------------------------------------------------------------
| POST /user/counter-offers/:counterOfferId/reject
|--------------------------------------------------------------------------
*/

const rejectCounterOfferByUser =
  async (
    req,
    res,
    next
  ) => {
    try {
      const userId =
        requireAuthenticatedId(
          req,
          "user"
        );

      const result =
        await vendorAcceptanceService
          .rejectCounterOfferByUser({
            counterOfferId:
              req.params.counterOfferId,

            userId,

            remarks:
              req.body?.remarks ??
              req.body?.reason ??
              null
          });

      return sendSuccessResponse(
        res,
        {
          statusCode: 200,

          message:
            "Counter offer rejected successfully",

          data: result
        }
      );
    } catch (error) {
      return next(error);
    }
  };

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  acceptBooking,
  rejectBooking,
  createCounterOffer,
  acceptCounterOfferByUser,
  rejectCounterOfferByUser
};