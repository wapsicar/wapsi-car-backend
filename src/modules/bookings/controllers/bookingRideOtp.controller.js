"use strict";

const bookingRideOtpService = require(
  "../services/bookingRideOtp.service"
);

/*
|--------------------------------------------------------------------------
| Resolve Authenticated Actor
|--------------------------------------------------------------------------
*/

const resolveActor = (
  req
) => {
  const accountType =
    String(
      req.accountType ??
      req.user?.accountType ??
      req.user?.account_type ??
      req.user?.role ??
      ""
    )
      .trim()
      .toLowerCase();

  const actorType =
    accountType === "super_admin"
      ? "admin"
      : accountType;

  const actorId =
    req.user?.id ??
    req.user?.adminId ??
    req.user?.vendorId ??
    req.user?.driverId ??
    req.user?.userId ??
    null;

  return {
    actorType,
    actorId
  };
};

/*
|--------------------------------------------------------------------------
| Send Ride Start OTP
|--------------------------------------------------------------------------
|
| POST /api/bookings/:bookingId/ride-start-otp/send
|
*/

const sendRideStartOtp = async (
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
      await bookingRideOtpService
        .sendRideStartOtp({
          bookingId:
            req.params.bookingId,

          actorType,

          actorId,

          remarks:
            req.body?.remarks
        });

    return res.status(
      200
    ).json({
      success: true,

      message:
        "Ride-start OTP sent successfully",

      data:
        result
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
| Verify Ride Start OTP
|--------------------------------------------------------------------------
|
| POST /api/bookings/:bookingId/ride-start-otp/verify
|
| Successful verification automatically changes booking status:
| driver_arrived -> ride_started
|
*/

const verifyRideStartOtp = async (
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
      await bookingRideOtpService
        .verifyRideStartOtp({
          bookingId:
            req.params.bookingId,

          otp:
            req.body?.otp,

          actorType,

          actorId,

          remarks:
            req.body?.remarks
        });

    return res.status(
      200
    ).json({
      success: true,

      message:
        result.transition
          ?.alreadyUpdated
          ? "Ride was already started"
          : "OTP verified and ride started successfully",

      data:
        result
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
| Resend Ride Start OTP
|--------------------------------------------------------------------------
|
| POST /api/bookings/:bookingId/ride-start-otp/resend
|
*/

const resendRideStartOtp = async (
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
      await bookingRideOtpService
        .resendRideStartOtp({
          bookingId:
            req.params.bookingId,

          actorType,

          actorId,

          remarks:
            req.body?.remarks
        });

    return res.status(
      200
    ).json({
      success: true,

      message:
        "Ride-start OTP resent successfully",

      data:
        result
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
  sendRideStartOtp,
  verifyRideStartOtp,
  resendRideStartOtp
};
