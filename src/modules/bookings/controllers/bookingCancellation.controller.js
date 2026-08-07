const bookingCancellationService = require(
  "../services/bookingCancellation.service"
);

/*
|--------------------------------------------------------------------------
| Resolve Authenticated Actor
|--------------------------------------------------------------------------
*/

const resolveAuthenticatedActor = (
  req
) => {
  const user =
    req.user ||
    req.auth ||
    {};

  const actorType =
    user.accountType ??
    user.account_type ??
    user.type ??
    null;

  const normalizedActorType =
    actorType
      ? String(actorType)
          .trim()
          .toLowerCase()
      : null;

  let actorId =
    user.id ??
    user.userId ??
    user.user_id ??
    null;

  if (
    normalizedActorType ===
    "admin"
  ) {
    actorId =
      user.adminId ??
      user.admin_id ??
      actorId;
  }

  if (
    normalizedActorType ===
    "vendor"
  ) {
    actorId =
      user.vendorId ??
      user.vendor_id ??
      actorId;
  }

  if (
    normalizedActorType ===
    "driver"
  ) {
    actorId =
      user.driverId ??
      user.driver_id ??
      actorId;
  }

  const vendorId =
    user.vendorId ??
    user.vendor_id ??
    null;

  return {
    actorType:
      normalizedActorType,

    actorId,

    vendorId
  };
};

/*
|--------------------------------------------------------------------------
| Resolve Cancellation Reason
|--------------------------------------------------------------------------
*/

const resolveCancellationReason = (
  req
) => {
  return (
    req.body
      ?.cancellationReason ??
    req.body
      ?.cancellation_reason ??
    req.body
      ?.reason ??
    req.body
      ?.remarks ??
    null
  );
};

/*
|--------------------------------------------------------------------------
| Cancel Booking
|--------------------------------------------------------------------------
*/

const cancelBooking = async (
  req,
  res,
  next
) => {
  try {
    const {
      actorType,
      actorId,
      vendorId
    } =
      resolveAuthenticatedActor(
        req
      );

    const payload = {
      bookingId:
        req.params.bookingId,

      actorType,

      actorId,

      actorVendorId:
        vendorId,

      reason:
        resolveCancellationReason(
          req
        )
    };

    const result =
      await bookingCancellationService
        .cancelBooking(
          payload
        );

    return res
      .status(200)
      .json({
        success: true,

        message:
          result
            .cancellation
            .alreadyCancelled
            ? "Booking is already cancelled"
            : "Booking cancelled successfully",

        data:
          result,

        meta:
          null
      });
  } catch (
    error
  ) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  cancelBooking
};
