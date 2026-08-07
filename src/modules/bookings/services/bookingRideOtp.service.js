"use strict";

const otpService = require(
  "../../auth/services/otp.service"
);

const bookingRepository = require(
  "../repositories/booking.repository"
);

const bookingAssignmentRepository =
  require(
    "../repositories/bookingAssignment.repository"
  );

const bookingStatusService = require(
  "./bookingStatus.service"
);

/*
|--------------------------------------------------------------------------
| Ride OTP Constants
|--------------------------------------------------------------------------
*/

const RIDE_START_OTP_PURPOSE =
  "ride_start";

const BOOKING_REFERENCE_TYPE =
  "booking";

const RIDE_START_ALLOWED_STATUSES =
  Object.freeze([
    "driver_arrived"
  ]);

const ALLOWED_ACTOR_TYPES =
  new Set([
    "driver",
    "vendor",
    "admin",
    "system"
  ]);

/*
|--------------------------------------------------------------------------
| Service Error
|--------------------------------------------------------------------------
*/

const createServiceError = (
  message,
  statusCode = 400,
  code = "BOOKING_RIDE_OTP_ERROR",
  details = null
) => {
  const error =
    new Error(
      message
    );

  error.statusCode =
    statusCode;

  error.code =
    code;

  if (
    details !== null
  ) {
    error.details =
      details;
  }

  return error;
};

/*
|--------------------------------------------------------------------------
| Normalize Positive ID
|--------------------------------------------------------------------------
*/

const normalizeId = (
  value,
  fieldName
) => {
  const normalizedValue =
    Number(
      value
    );

  if (
    !Number.isSafeInteger(
      normalizedValue
    ) ||
    normalizedValue <= 0
  ) {
    throw createServiceError(
      `${fieldName} must be a valid positive integer`,
      422,
      "INVALID_IDENTIFIER",
      {
        field:
          fieldName
      }
    );
  }

  return normalizedValue;
};

/*
|--------------------------------------------------------------------------
| Normalize Optional ID
|--------------------------------------------------------------------------
*/

const normalizeOptionalId = (
  value,
  fieldName
) => {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  return normalizeId(
    value,
    fieldName
  );
};

/*
|--------------------------------------------------------------------------
| Normalize Actor Type
|--------------------------------------------------------------------------
*/

const normalizeActorType = (
  actorType
) => {
  const normalizedActorType =
    String(
      actorType || ""
    )
      .trim()
      .toLowerCase();

  if (
    !ALLOWED_ACTOR_TYPES.has(
      normalizedActorType
    )
  ) {
    throw createServiceError(
      "actorType must be driver, vendor, admin, or system",
      422,
      "INVALID_ACTOR_TYPE"
    );
  }

  return normalizedActorType;
};

/*
|--------------------------------------------------------------------------
| Normalize Remarks
|--------------------------------------------------------------------------
*/

const normalizeRemarks = (
  remarks
) => {
  if (
    remarks === undefined ||
    remarks === null
  ) {
    return null;
  }

  const normalizedRemarks =
    String(
      remarks
    )
      .trim();

  if (
    normalizedRemarks.length === 0
  ) {
    return null;
  }

  if (
    normalizedRemarks.length > 1000
  ) {
    throw createServiceError(
      "remarks must not exceed 1000 characters",
      422,
      "INVALID_REMARKS"
    );
  }

  return normalizedRemarks;
};

/*
|--------------------------------------------------------------------------
| Normalize OTP
|--------------------------------------------------------------------------
*/

const normalizeOtp = (
  otp
) => {
  const normalizedOtp =
    String(
      otp || ""
    )
      .trim();

  if (
    !/^\d{4,8}$/.test(
      normalizedOtp
    )
  ) {
    throw createServiceError(
      "A valid numeric OTP is required",
      422,
      "INVALID_OTP"
    );
  }

  return normalizedOtp;
};

/*
|--------------------------------------------------------------------------
| Normalize Mobile
|--------------------------------------------------------------------------
*/

const normalizeMobile = (
  mobile
) => {
  if (
    typeof mobile !== "string" ||
    !mobile.trim()
  ) {
    throw createServiceError(
      "Booking user mobile number is missing",
      409,
      "BOOKING_USER_MOBILE_MISSING"
    );
  }

  const normalizedMobile =
    mobile
      .replace(
        /[\s()-]/g,
        ""
      )
      .trim();

  if (
    normalizedMobile.length < 10 ||
    normalizedMobile.length > 20
  ) {
    throw createServiceError(
      "Booking user mobile number is invalid",
      409,
      "BOOKING_USER_MOBILE_INVALID"
    );
  }

  return normalizedMobile;
};

/*
|--------------------------------------------------------------------------
| Get Booking Details
|--------------------------------------------------------------------------
*/

const getBookingDetails = async (
  bookingId
) => {
  const booking =
    await bookingRepository
      .getDetailsById(
        bookingId
      );

  if (!booking) {
    throw createServiceError(
      "Booking not found",
      404,
      "BOOKING_NOT_FOUND"
    );
  }

  return booking;
};

/*
|--------------------------------------------------------------------------
| Get Active Booking Assignment
|--------------------------------------------------------------------------
*/

const getActiveAssignment =
  async (
    bookingId
  ) => {
    const assignment =
      await bookingAssignmentRepository
        .getDetailsByBookingId(
          bookingId
        );

    if (!assignment) {
      throw createServiceError(
        "Booking does not have an active assignment",
        409,
        "ACTIVE_BOOKING_ASSIGNMENT_NOT_FOUND"
      );
    }

    return assignment;
  };

/*
|--------------------------------------------------------------------------
| Validate Complete Assignment
|--------------------------------------------------------------------------
*/

const assertCompleteAssignment = ({
  booking,
  assignment
}) => {
  if (
    !booking.vendor_id ||
    !booking.driver_id ||
    !booking.vehicle_id
  ) {
    throw createServiceError(
      "Booking assignment is incomplete",
      409,
      "BOOKING_ASSIGNMENT_INCOMPLETE"
    );
  }

  if (
    !assignment.vendor_id ||
    !assignment.driver_id ||
    !assignment.vehicle_id
  ) {
    throw createServiceError(
      "Active assignment is incomplete",
      409,
      "ACTIVE_ASSIGNMENT_INCOMPLETE"
    );
  }

  if (
    Number(
      booking.vendor_id
    ) !==
      Number(
        assignment.vendor_id
      ) ||
    Number(
      booking.driver_id
    ) !==
      Number(
        assignment.driver_id
      ) ||
    Number(
      booking.vehicle_id
    ) !==
      Number(
        assignment.vehicle_id
      )
  ) {
    throw createServiceError(
      "Booking and active assignment do not match",
      409,
      "BOOKING_ASSIGNMENT_MISMATCH"
    );
  }
};

/*
|--------------------------------------------------------------------------
| Validate Booking Status for Ride Start OTP
|--------------------------------------------------------------------------
*/

const assertRideStartOtpAllowed = (
  booking
) => {
  if (
    booking.status ===
    "ride_started"
  ) {
    throw createServiceError(
      "Ride has already started",
      409,
      "RIDE_ALREADY_STARTED"
    );
  }

  if (
    booking.status ===
    "ride_completed"
  ) {
    throw createServiceError(
      "Ride has already been completed",
      409,
      "RIDE_ALREADY_COMPLETED"
    );
  }

  if (
    [
      "cancelled_by_user",
      "cancelled_by_vendor",
      "cancelled_by_admin",
      "expired"
    ].includes(
      booking.status
    )
  ) {
    throw createServiceError(
      "Ride-start OTP cannot be used for this booking",
      409,
      "BOOKING_NOT_ACTIVE",
      {
        bookingStatus:
          booking.status
      }
    );
  }

  if (
    !RIDE_START_ALLOWED_STATUSES
      .includes(
        booking.status
      )
  ) {
    throw createServiceError(
      "Ride-start OTP can only be used after the driver has arrived",
      409,
      "DRIVER_NOT_ARRIVED",
      {
        currentStatus:
          booking.status,

        requiredStatus:
          "driver_arrived"
      }
    );
  }
};

/*
|--------------------------------------------------------------------------
| Authorize Ride OTP Actor
|--------------------------------------------------------------------------
*/

const assertActorCanManageRideOtp = ({
  booking,
  assignment,
  actorType,
  actorId
}) => {
  if (
    actorType ===
    "system"
  ) {
    return;
  }

  if (!actorId) {
    throw createServiceError(
      "actorId is required",
      422,
      "ACTOR_ID_REQUIRED"
    );
  }

  if (
    actorType ===
    "admin"
  ) {
    return;
  }

  if (
    actorType ===
    "vendor"
  ) {
    if (
      Number(
        booking.vendor_id
      ) !== actorId ||
      Number(
        assignment.vendor_id
      ) !== actorId
    ) {
      throw createServiceError(
        "This booking does not belong to the authenticated vendor",
        403,
        "VENDOR_BOOKING_MISMATCH"
      );
    }

    return;
  }

  if (
    actorType ===
    "driver"
  ) {
    if (
      Number(
        booking.driver_id
      ) !== actorId ||
      Number(
        assignment.driver_id
      ) !== actorId
    ) {
      throw createServiceError(
        "This booking is not assigned to the authenticated driver",
        403,
        "DRIVER_BOOKING_MISMATCH"
      );
    }

    return;
  }

  throw createServiceError(
    "You are not allowed to manage the ride-start OTP",
    403,
    "RIDE_OTP_FORBIDDEN"
  );
};

/*
|--------------------------------------------------------------------------
| Validate Booking User
|--------------------------------------------------------------------------
*/

const assertBookingHasUser = (
  booking
) => {
  if (!booking.user_id) {
    throw createServiceError(
      "Booking user information is missing",
      409,
      "BOOKING_USER_MISSING"
    );
  }
};

/*
|--------------------------------------------------------------------------
| Prepare Ride OTP Context
|--------------------------------------------------------------------------
*/

const prepareRideOtpContext =
  async ({
    bookingId,
    actorType,
    actorId
  }) => {
    const normalizedBookingId =
      normalizeId(
        bookingId,
        "bookingId"
      );

    const normalizedActorType =
      normalizeActorType(
        actorType
      );

    const normalizedActorId =
      normalizeOptionalId(
        actorId,
        "actorId"
      );

    const booking =
      await getBookingDetails(
        normalizedBookingId
      );

    const assignment =
      await getActiveAssignment(
        normalizedBookingId
      );

    assertBookingHasUser(
      booking
    );

    assertCompleteAssignment({
      booking,
      assignment
    });

    assertRideStartOtpAllowed(
      booking
    );

    assertActorCanManageRideOtp({
      booking,
      assignment,

      actorType:
        normalizedActorType,

      actorId:
        normalizedActorId
    });

    const userMobile =
      normalizeMobile(
        booking.user_mobile
      );

    return {
      bookingId:
        normalizedBookingId,

      actorType:
        normalizedActorType,

      actorId:
        normalizedActorId,

      booking,
      assignment,
      userMobile
    };
  };

/*
|--------------------------------------------------------------------------
| Build Public Booking Result
|--------------------------------------------------------------------------
*/

const buildBookingResult = (
  context
) => {
  return {
    id:
      context.booking.id,

    booking_number:
      context.booking
        .booking_number,

    status:
      context.booking.status,

    user_id:
      context.booking.user_id,

    user_name:
      context.booking
        .user_name,

    user_mobile:
      context.userMobile,

    vendor_id:
      context.booking.vendor_id,

    driver_id:
      context.booking.driver_id,

    vehicle_id:
      context.booking.vehicle_id
  };
};

/*
|--------------------------------------------------------------------------
| Build Public Assignment Result
|--------------------------------------------------------------------------
*/

const buildAssignmentResult = (
  context
) => {
  return {
    id:
      context.assignment.id,

    vendor_id:
      context.assignment
        .vendor_id,

    driver_id:
      context.assignment
        .driver_id,

    driver_name:
      context.assignment
        .driver_name,

    driver_mobile:
      context.assignment
        .driver_mobile,

    vehicle_id:
      context.assignment
        .vehicle_id,

    registration_number:
      context.assignment
        .registration_number
  };
};

/*
|--------------------------------------------------------------------------
| Send Ride Start OTP
|--------------------------------------------------------------------------
*/

const sendRideStartOtp =
  async ({
    bookingId,
    actorType,
    actorId = null,
    remarks = null
  }) => {
    const context =
      await prepareRideOtpContext({
        bookingId,
        actorType,
        actorId
      });

    const normalizedRemarks =
      normalizeRemarks(
        remarks
      );

    const otpResult =
      await otpService.sendOtp({
        mobile:
          context.userMobile,

        purpose:
          RIDE_START_OTP_PURPOSE,

        referenceType:
          BOOKING_REFERENCE_TYPE,

        referenceId:
          context.bookingId
      });

    return {
      booking:
        buildBookingResult(
          context
        ),

      assignment:
        buildAssignmentResult(
          context
        ),

      otp: {
        otp_id:
          otpResult.otp_id,

        purpose:
          otpResult.purpose,

        reference_type:
          otpResult
            .reference_type,

        reference_id:
          otpResult
            .reference_id,

        expires_at:
          otpResult
            .expires_at,

        expires_in_seconds:
          otpResult
            .expires_in_seconds,

        development_otp:
          otpResult
            .development_otp
      },

      requested_by: {
        type:
          context.actorType,

        id:
          context.actorId
      },

      remarks:
        normalizedRemarks
    };
  };

/*
|--------------------------------------------------------------------------
| Verify Ride Start OTP
|--------------------------------------------------------------------------
*/

const verifyRideStartOtp =
  async ({
    bookingId,
    otp,
    actorType,
    actorId = null,
    remarks = null
  }) => {
    const context =
      await prepareRideOtpContext({
        bookingId,
        actorType,
        actorId
      });

    const normalizedOtp =
      normalizeOtp(
        otp
      );

    const normalizedRemarks =
      normalizeRemarks(
        remarks
      );

    const verification =
      await otpService.verifyOtp({
        mobile:
          context.userMobile,

        purpose:
          RIDE_START_OTP_PURPOSE,

        otp:
          normalizedOtp,

        referenceType:
          BOOKING_REFERENCE_TYPE,

        referenceId:
          context.bookingId
      });

    if (
      verification &&
      verification.verified === false
    ) {
      throw createServiceError(
        "Ride-start OTP verification failed",
        422,
        "RIDE_START_OTP_VERIFICATION_FAILED"
      );
    }

    const statusResult =
      await bookingStatusService
        .markRideStarted({
          bookingId:
            context.bookingId,

          actorType:
            context.actorType,

          actorId:
            context.actorId,

          remarks:
            normalizedRemarks ||
            "Ride started after successful OTP verification"
        });

    return {
      booking:
        statusResult.booking,

      transition:
        statusResult.transition,

      otp: {
        verified:
          verification
            ?.verified !== false,

        otp_id:
          verification
            ?.otp_id ||
          verification
            ?.id ||
          null,

        purpose:
          verification
            ?.purpose ||
          RIDE_START_OTP_PURPOSE,

        reference_type:
          verification
            ?.reference_type ||
          BOOKING_REFERENCE_TYPE,

        reference_id:
          verification
            ?.reference_id ||
          context.bookingId,

        verified_at:
          verification
            ?.verified_at ||
          null
      },

      assignment:
        buildAssignmentResult(
          context
        ),

      verified_by: {
        type:
          context.actorType,

        id:
          context.actorId
      },

      remarks:
        normalizedRemarks
    };
  };

/*
|--------------------------------------------------------------------------
| Resend Ride Start OTP
|--------------------------------------------------------------------------
*/

const resendRideStartOtp =
  async ({
    bookingId,
    actorType,
    actorId = null,
    remarks = null
  }) => {
    const context =
      await prepareRideOtpContext({
        bookingId,
        actorType,
        actorId
      });

    const normalizedRemarks =
      normalizeRemarks(
        remarks
      );

    const otpResult =
      await otpService.resendOtp({
        mobile:
          context.userMobile,

        purpose:
          RIDE_START_OTP_PURPOSE,

        referenceType:
          BOOKING_REFERENCE_TYPE,

        referenceId:
          context.bookingId
      });

    return {
      booking:
        buildBookingResult(
          context
        ),

      assignment:
        buildAssignmentResult(
          context
        ),

      otp: {
        otp_id:
          otpResult.otp_id,

        purpose:
          otpResult.purpose,

        reference_type:
          otpResult
            .reference_type,

        reference_id:
          otpResult
            .reference_id,

        expires_at:
          otpResult
            .expires_at,

        expires_in_seconds:
          otpResult
            .expires_in_seconds,

        development_otp:
          otpResult
            .development_otp
      },

      requested_by: {
        type:
          context.actorType,

        id:
          context.actorId
      },

      remarks:
        normalizedRemarks
    };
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
