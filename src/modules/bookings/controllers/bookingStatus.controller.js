"use strict";

const bookingStatusService = require(
  "../services/bookingStatus.service"
);

/*
|--------------------------------------------------------------------------
| Resolve Authenticated Actor
|--------------------------------------------------------------------------
*/

const resolveActor = (
  req
) => {
  const user =
    req.user || {};

  const actorType =
    user.accountType ??
    user.account_type ??
    user.type ??
    user.role ??
    user.userType ??
    user.user_type;

  const normalizedActorType =
    actorType
      ? String(
          actorType
        )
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

  return {
    actorType:
      normalizedActorType,

    actorId
  };
};

/*
|--------------------------------------------------------------------------
| Resolve Remarks
|--------------------------------------------------------------------------
*/

const resolveRemarks = (
  req
) => {
  return (
    req.body?.remarks ??
    req.body?.note ??
    req.body?.notes ??
    null
  );
};

/*
|--------------------------------------------------------------------------
| Send Status Response
|--------------------------------------------------------------------------
*/

const sendStatusResponse = (
  res,
  {
    message,
    result
  }
) => {
  return res
    .status(
      200
    )
    .json({
      success: true,
      message,
      data:
        result,
      meta:
        null
    });
};

/*
|--------------------------------------------------------------------------
| Driver On the Way
|--------------------------------------------------------------------------
*/

const markDriverOnTheWay =
  async (
    req,
    res,
    next
  ) => {
    try {
      const {
        actorType,
        actorId
      } =
        resolveActor(
          req
        );

      const result =
        await bookingStatusService
          .markDriverOnTheWay({
            bookingId:
              req.params
                .bookingId,

            actorType,
            actorId,

            remarks:
              resolveRemarks(
                req
              )
          });

      return sendStatusResponse(
        res,
        {
          message:
            result
              .transition
              .alreadyUpdated
              ? "Driver is already on the way"
              : "Driver marked as on the way",

          result
        }
      );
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
| Driver Arrived
|--------------------------------------------------------------------------
*/

const markDriverArrived =
  async (
    req,
    res,
    next
  ) => {
    try {
      const {
        actorType,
        actorId
      } =
        resolveActor(
          req
        );

      const result =
        await bookingStatusService
          .markDriverArrived({
            bookingId:
              req.params
                .bookingId,

            actorType,
            actorId,

            remarks:
              resolveRemarks(
                req
              )
          });

      return sendStatusResponse(
        res,
        {
          message:
            result
              .transition
              .alreadyUpdated
              ? "Driver is already marked as arrived"
              : "Driver arrival recorded successfully",

          result
        }
      );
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
| Ride Started
|--------------------------------------------------------------------------
|
| Direct ride-start controller intentionally removed.
|
| Ride can only start after successful booking-specific OTP verification
| through bookingRideOtp.controller.js.
|
*/

/*
|--------------------------------------------------------------------------
| Ride Completed
|--------------------------------------------------------------------------
*/

const markRideCompleted =
  async (
    req,
    res,
    next
  ) => {
    try {
      const {
        actorType,
        actorId
      } =
        resolveActor(
          req
        );

      const result =
        await bookingStatusService
          .markRideCompleted({
            bookingId:
              req.params
                .bookingId,

            actorType,
            actorId,

            remarks:
              resolveRemarks(
                req
              )
          });

      return sendStatusResponse(
        res,
        {
          message:
            result
              .transition
              .alreadyUpdated
              ? "Ride is already completed"
              : "Ride completed successfully",

          result
        }
      );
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
| Get Booking Status Timeline
|--------------------------------------------------------------------------
*/

const getBookingStatusTimeline =
  async (
    req,
    res,
    next
  ) => {
    try {
      const {
        actorType,
        actorId
      } =
        resolveActor(
          req
        );

      const result =
        await bookingStatusService
          .getBookingStatusTimeline({
            bookingId:
              req.params
                .bookingId,

            actorType,
            actorId
          });

      return res
        .status(
          200
        )
        .json({
          success: true,

          message:
            "Booking status timeline fetched successfully",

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
  markDriverOnTheWay,
  markDriverArrived,
  markRideCompleted,
  getBookingStatusTimeline
};