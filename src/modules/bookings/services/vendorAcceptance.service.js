const database = require(
  "../../../config/database"
);

const bookingRepository = require(
  "../repositories/booking.repository"
);

const bookingVendorRequestRepository = require(
  "../repositories/bookingVendorRequest.repository"
);

const bookingStatusHistoryRepository = require(
  "../repositories/bookingStatusHistory.repository"
);

const vendorMatchingService = require(
  "./vendorMatching.service"
);

const AppError = require(
  "../../../utils/AppError"
);

const logger = require(
  "../../../config/logger"
);

const {
  cancelBookingExpiry
} = require(
  "../../../queues/bookingExpiry.queue"
);


const {
  getIO,
  isSocketInitialized
} = require(
  "../../../sockets"
);

const {
  BOOKING_SOCKET_EVENTS,
  emitToBooking,
  emitBookingEventToUser,
  emitBookingEventToVendor,
  emitBookingEventToAdmins
} = require(
  "../../../sockets/booking.socket"
);

const counterOfferRepository = require(
  "../../booking-offers/repositories/counterOffer.repository"
);

const {
  scheduleCounterOfferExpiry,
  cancelCounterOfferExpiry
} = require(
  "../../../queues/counterOfferExpiry.queue"
);

const {
  queueVendorAcceptedNotification,
  queueBookingStatusNotification,
  queueCounterOfferNotification,
  queueCounterOfferAcceptedNotification,
  queueCounterOfferRejectedNotification
} = require(
  "../../../queues/bookingNotification.queue"
);

/*
|--------------------------------------------------------------------------
| Vendor Acceptance Service
|--------------------------------------------------------------------------
| Responsibilities:
|
| - Vendor booking request validate karna
| - Booking expiry aur current status verify karna
| - First-vendor atomic acceptance
| - Vendor rejection
| - Booking vendor requests update karna
| - Status history maintain karna
| - Post-commit queues aur Socket.IO events trigger karna
|
| Counter-offer methods agle parts mein add hongi.
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| Constants
|--------------------------------------------------------------------------
*/

const ACCEPTABLE_BOOKING_STATUSES =
  Object.freeze([
    "searching_vendor"
  ]);

const COUNTER_OFFER_ACCEPTABLE_STATUSES =
  Object.freeze([
    "searching_vendor",
    "counter_offer_pending"
  ]);

const VENDOR_REQUEST_PENDING_STATUSES =
  Object.freeze([
    "pending",
    "counter_offered"
  ]);

const TERMINAL_BOOKING_STATUSES =
  Object.freeze([
    "ride_completed",
    "cancelled_by_user",
    "cancelled_by_vendor",
    "cancelled_by_admin",
    "expired"
  ]);

/*
|--------------------------------------------------------------------------
| Normalize Positive Integer
|--------------------------------------------------------------------------
*/

const normalizePositiveInteger = (
  value,
  fieldName
) => {
  const normalizedValue =
    Number(value);

  if (
    !Number.isInteger(
      normalizedValue
    ) ||
    normalizedValue <= 0
  ) {
    throw new AppError(
      `${fieldName} must be a valid positive integer`,
      422,
      "VALIDATION_ERROR",
      {
        field: fieldName,
        value
      }
    );
  }

  return normalizedValue;
};

/*
|--------------------------------------------------------------------------
| Normalize Optional String
|--------------------------------------------------------------------------
*/

const normalizeOptionalString = (
  value,
  maxLength = null
) => {
  if (
    value === undefined ||
    value === null
  ) {
    return null;
  }

  const normalizedValue =
    String(value).trim();

  if (!normalizedValue) {
    return null;
  }

  if (
    maxLength &&
    normalizedValue.length >
      maxLength
  ) {
    throw new AppError(
      `Value cannot exceed ${maxLength} characters`,
      422,
      "VALIDATION_ERROR",
      {
        maximum_length:
          maxLength
      }
    );
  }

  return normalizedValue;
};

/*
|--------------------------------------------------------------------------
| Normalize Fare
|--------------------------------------------------------------------------
*/

const normalizeFare = (
  value,
  fieldName = "Fare"
) => {
  const normalizedValue =
    Number(value);

  if (
    !Number.isFinite(
      normalizedValue
    ) ||
    normalizedValue <= 0
  ) {
    throw new AppError(
      `${fieldName} must be a valid amount greater than zero`,
      422,
      "INVALID_FARE_AMOUNT",
      {
        field: fieldName,
        value
      }
    );
  }

  if (
    normalizedValue >
    999999999.99
  ) {
    throw new AppError(
      `${fieldName} exceeds the maximum allowed amount`,
      422,
      "FARE_AMOUNT_TOO_LARGE"
    );
  }

  return Number(
    normalizedValue.toFixed(2)
  );
};

/*
|--------------------------------------------------------------------------
| Normalize Optional Fare
|--------------------------------------------------------------------------
*/

const normalizeOptionalFare = (
  value,
  fieldName = "Fare"
) => {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  return normalizeFare(
    value,
    fieldName
  );
};

/*
|--------------------------------------------------------------------------
| Normalize Booking Status
|--------------------------------------------------------------------------
*/

const normalizeStatus = (
  status
) => {
  if (
    typeof status !== "string"
  ) {
    return null;
  }

  const normalizedStatus =
    status.trim().toLowerCase();

  return normalizedStatus || null;
};

/*
|--------------------------------------------------------------------------
| Check Booking Expiry
|--------------------------------------------------------------------------
*/

const isBookingExpired = (
  booking
) => {
  if (
    !booking ||
    !booking.expires_at
  ) {
    return false;
  }

  const expiryTime =
    new Date(
      booking.expires_at
    ).getTime();

  if (
    Number.isNaN(expiryTime)
  ) {
    return false;
  }

  return expiryTime <= Date.now();
};

/*
|--------------------------------------------------------------------------
| Ensure Booking Exists
|--------------------------------------------------------------------------
*/

const requireBooking = (
  booking
) => {
  if (!booking) {
    throw new AppError(
      "Booking not found",
      404,
      "BOOKING_NOT_FOUND"
    );
  }

  return booking;
};

/*
|--------------------------------------------------------------------------
| Ensure Booking Is Not Terminal
|--------------------------------------------------------------------------
*/

const ensureBookingNotTerminal = (
  booking
) => {
  const status =
    normalizeStatus(
      booking.status
    );

  if (
    TERMINAL_BOOKING_STATUSES.includes(
      status
    )
  ) {
    throw new AppError(
      "This booking can no longer be modified",
      409,
      "BOOKING_ALREADY_FINALIZED",
      {
        booking_id:
          Number(booking.id),
        status
      }
    );
  }

  return true;
};

/*
|--------------------------------------------------------------------------
| Ensure Booking Not Expired
|--------------------------------------------------------------------------
*/

const ensureBookingNotExpired = (
  booking
) => {
  if (
    isBookingExpired(booking)
  ) {
    throw new AppError(
      "Booking request has expired",
      409,
      "BOOKING_REQUEST_EXPIRED",
      {
        booking_id:
          Number(booking.id),
        expires_at:
          booking.expires_at
      }
    );
  }

  return true;
};

/*
|--------------------------------------------------------------------------
| Ensure Booking Has No Accepted Vendor
|--------------------------------------------------------------------------
*/

const ensureBookingHasNoVendor = (
  booking
) => {
  if (booking.vendor_id) {
    throw new AppError(
      "Booking has already been accepted by another vendor",
      409,
      "BOOKING_ALREADY_ACCEPTED",
      {
        booking_id:
          Number(booking.id),
        accepted_vendor_id:
          Number(
            booking.vendor_id
          )
      }
    );
  }

  return true;
};

/*
|--------------------------------------------------------------------------
| Ensure Booking Status Is Acceptable
|--------------------------------------------------------------------------
*/

const ensureBookingStatusAllowed = (
  booking,
  allowedStatuses,
  actionName
) => {
  const status =
    normalizeStatus(
      booking.status
    );

  if (
    !allowedStatuses.includes(
      status
    )
  ) {
    throw new AppError(
      `Booking cannot be ${actionName} in its current status`,
      409,
      "INVALID_BOOKING_STATUS",
      {
        booking_id:
          Number(booking.id),
        current_status:
          status,
        allowed_statuses:
          allowedStatuses
      }
    );
  }

  return true;
};

/*
|--------------------------------------------------------------------------
| Ensure Vendor Request Exists
|--------------------------------------------------------------------------
*/

const requireVendorRequest = (
  vendorRequest,
  {
    bookingId,
    vendorId
  }
) => {
  if (!vendorRequest) {
    throw new AppError(
      "This booking request was not sent to the vendor",
      403,
      "VENDOR_BOOKING_REQUEST_NOT_FOUND",
      {
        booking_id:
          bookingId,
        vendor_id:
          vendorId
      }
    );
  }

  return vendorRequest;
};

/*
|--------------------------------------------------------------------------
| Ensure Vendor Request Is Actionable
|--------------------------------------------------------------------------
*/

const ensureVendorRequestActionable = (
  vendorRequest,
  allowedStatuses =
    VENDOR_REQUEST_PENDING_STATUSES
) => {
  const status =
    normalizeStatus(
      vendorRequest
        .response_status
    );

  if (
    !allowedStatuses.includes(
      status
    )
  ) {
    throw new AppError(
      "Vendor has already responded to this booking request",
      409,
      "VENDOR_REQUEST_ALREADY_RESPONDED",
      {
        vendor_request_id:
          Number(
            vendorRequest.id
          ),
        response_status:
          status
      }
    );
  }

  return true;
};

/*
|--------------------------------------------------------------------------
| Validate Vendor Against Booking
|--------------------------------------------------------------------------
*/

const validateVendorEligibility = async (
  {
    booking,
    vendorId,

    requireAvailableDriver = true,
    requireAvailableVehicle = true,
    requireMinimumWalletBalance = true
  },
  connection = null
) => {
  const matchingCityId =
    booking.from_city_id;

  if (!matchingCityId) {
    throw new AppError(
      "Booking pickup city is not available",
      422,
      "BOOKING_CITY_NOT_AVAILABLE",
      {
        booking_id:
          Number(booking.id)
      }
    );
  }

  return vendorMatchingService
    .requireEligibleVendorById(
      {
        vendorId,

        serviceId:
          booking.service_id,

        cityId:
          matchingCityId,

        vehicleTypeId:
          booking.vehicle_type_id,

        requireAvailableDriver,
        requireAvailableVehicle,
        requireMinimumWalletBalance
      },
      connection
    );
};

/*
|--------------------------------------------------------------------------
| Build Accepted Booking Payload
|--------------------------------------------------------------------------
*/

const buildAcceptedBookingPayload = ({
  booking,
  vendorId,
  finalFare
}) => {
  return {
    booking_id:
      Number(booking.id),

    booking_number:
      booking.booking_number,

    user_id:
      Number(booking.user_id),

    vendor_id:
      Number(vendorId),

    service_id:
      Number(booking.service_id),

    service_type:
      booking.service_type,

    vehicle_type_id:
      Number(
        booking.vehicle_type_id
      ),

    final_fare:
      Number(finalFare),

    status:
      "vendor_accepted",

    accepted_at:
      new Date().toISOString()
  };
};

/*
|--------------------------------------------------------------------------
| Build Rejected Booking Payload
|--------------------------------------------------------------------------
*/

const buildRejectedBookingPayload = ({
  booking,
  vendorId,
  remarks = null
}) => {
  return {
    booking_id:
      Number(booking.id),

    booking_number:
      booking.booking_number,

    vendor_id:
      Number(vendorId),

    response_status:
      "rejected",

    booking_status:
      booking.status,

    remarks
  };
};

/*
|--------------------------------------------------------------------------
| Safe Post-Commit Task
|--------------------------------------------------------------------------
*/

const runPostCommitTask = async (
  taskName,
  callback,
  context = {}
) => {
  try {
    return await callback();
  } catch (error) {
    logger.error(
      {
        task: taskName,
        ...context,
        error:
          error.message,
        stack:
          error.stack
      },
      "Vendor acceptance post-commit task failed"
    );

    return null;
  }
};

/*
|--------------------------------------------------------------------------
| Lock and Validate Booking Context
|--------------------------------------------------------------------------
| Accept, reject aur counter-offer transactions is common helper ko use
| karengi.
|--------------------------------------------------------------------------
*/

const getLockedVendorBookingContext =
  async (
    {
      bookingId,
      vendorId,
      allowedBookingStatuses,
      allowedRequestStatuses =
        VENDOR_REQUEST_PENDING_STATUSES,

      validateExpiry = true,
      validateNoVendor = true,

      requireVendorEligibility =
        false,

      requireAvailableDriver = true,
      requireAvailableVehicle = true,
      requireMinimumWalletBalance =
        true,

      actionName =
        "processed"
    },
    connection
  ) => {
    if (!connection) {
      throw new Error(
        "Database transaction connection is required"
      );
    }

    const normalizedBookingId =
      normalizePositiveInteger(
        bookingId,
        "Booking ID"
      );

    const normalizedVendorId =
      normalizePositiveInteger(
        vendorId,
        "Vendor ID"
      );

    /*
    |--------------------------------------------------------------------------
    | Lock Booking Row
    |--------------------------------------------------------------------------
    */

    const booking =
      requireBooking(
        await bookingRepository
          .findByIdForUpdate(
            normalizedBookingId,
            connection
          )
      );

    ensureBookingNotTerminal(
      booking
    );

    ensureBookingStatusAllowed(
      booking,
      allowedBookingStatuses,
      actionName
    );

    if (validateExpiry) {
      ensureBookingNotExpired(
        booking
      );
    }

    if (validateNoVendor) {
      ensureBookingHasNoVendor(
        booking
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Lock Vendor Request Row
    |--------------------------------------------------------------------------
    */

    const vendorRequest =
      requireVendorRequest(
        await bookingVendorRequestRepository
          .findByBookingAndVendorForUpdate(
            {
              bookingId:
                normalizedBookingId,

              vendorId:
                normalizedVendorId
            },
            connection
          ),
        {
          bookingId:
            normalizedBookingId,

          vendorId:
            normalizedVendorId
        }
      );

    ensureVendorRequestActionable(
      vendorRequest,
      allowedRequestStatuses
    );

    /*
    |--------------------------------------------------------------------------
    | Optional Final Vendor Eligibility Check
    |--------------------------------------------------------------------------
    */

    let vendor = null;

    if (
      requireVendorEligibility
    ) {
      vendor =
        await validateVendorEligibility(
          {
            booking,
            vendorId:
              normalizedVendorId,

            requireAvailableDriver,
            requireAvailableVehicle,
            requireMinimumWalletBalance
          },
          connection
        );
    }

    return {
      bookingId:
        normalizedBookingId,

      vendorId:
        normalizedVendorId,

      booking,
      vendorRequest,
      vendor
    };
  };

/*
|--------------------------------------------------------------------------
| Process Post-Accept Events
|--------------------------------------------------------------------------
| Transaction commit hone ke baad call hoga.
|--------------------------------------------------------------------------
*/

const processVendorAcceptedPostCommit =
  async ({
    booking,
    vendorId,
    finalFare
  }) => {
    const payload =
      buildAcceptedBookingPayload({
        booking,
        vendorId,
        finalFare
      });

    await runPostCommitTask(
      "cancel-booking-expiry",
      () =>
        cancelBookingExpiry(
          booking.id
        ),
      {
        bookingId:
          booking.id,
        vendorId
      }
    );

    await runPostCommitTask(
      "queue-vendor-accepted-notification",
      () =>
        queueVendorAcceptedNotification({
          bookingId:
            booking.id,

          userId:
            booking.user_id,

          vendorId,

          finalFare,

          booking:
            payload
        }),
      {
        bookingId:
          booking.id,
        vendorId
      }
    );

    await runPostCommitTask(
      "queue-vendor-accepted-status-notification",
      () =>
        queueBookingStatusNotification({
          bookingId:
            booking.id,

          previousStatus:
            booking.status,

          status:
            "vendor_accepted",

          userId:
            booking.user_id,

          vendorId,

          driverId:
            null,

          remarks:
            "Vendor accepted booking"
        }),
      {
        bookingId:
          booking.id,
        vendorId
      }
    );

    if (
      isSocketInitialized()
    ) {
      await runPostCommitTask(
        "socket-vendor-accepted-events",
        async () => {
          const io = getIO();

          emitToBooking({
            io,

            bookingId:
              booking.id,

            event:
              BOOKING_SOCKET_EVENTS
                .VENDOR_ACCEPTED,

            data:
              payload
          });

          emitBookingEventToUser({
            io,

            userId:
              booking.user_id,

            event:
              BOOKING_SOCKET_EVENTS
                .VENDOR_ACCEPTED,

            data:
              payload
          });

          emitBookingEventToVendor({
            io,

            vendorId,

            event:
              BOOKING_SOCKET_EVENTS
                .VENDOR_ACCEPTED,

            data:
              payload
          });

          emitBookingEventToAdmins({
            io,

            event:
              BOOKING_SOCKET_EVENTS
                .VENDOR_ACCEPTED,

            data:
              payload
          });

          return true;
        },
        {
          bookingId:
            booking.id,
          vendorId
        }
      );
    }

    return payload;
  };

/*
|--------------------------------------------------------------------------
| Process Post-Reject Events
|--------------------------------------------------------------------------
*/

const processVendorRejectedPostCommit =
  async ({
    booking,
    vendorId,
    remarks = null
  }) => {
    const payload =
      buildRejectedBookingPayload({
        booking,
        vendorId,
        remarks
      });

    if (
      isSocketInitialized()
    ) {
      await runPostCommitTask(
        "socket-vendor-rejected-events",
        async () => {
          const io = getIO();

          emitBookingEventToVendor({
            io,

            vendorId,

            event:
              BOOKING_SOCKET_EVENTS
                .VENDOR_REJECTED,

            data:
              payload
          });

          emitBookingEventToAdmins({
            io,

            event:
              BOOKING_SOCKET_EVENTS
                .VENDOR_REJECTED,

            data:
              payload
          });

          return true;
        },
        {
          bookingId:
            booking.id,
          vendorId
        }
      );
    }

    return payload;
  };

/*
|--------------------------------------------------------------------------
| Part 1 Exports
|--------------------------------------------------------------------------
| Accept, reject aur counter-offer public methods agle parts mein add hongi.
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| Accept Booking
|--------------------------------------------------------------------------
| Pehla eligible vendor jo atomic update successfully karega booking usi ko
| milegi. Agar affectedRows = 0 ho to booking kisi aur vendor ne accept kar li,
| expire ho gayi ya current status change ho chuka hai.
|--------------------------------------------------------------------------
*/

const acceptBooking = async ({
  bookingId,
  vendorId,
  finalFare = null,
  remarks = null
}) => {
  const normalizedBookingId =
    normalizePositiveInteger(
      bookingId,
      "Booking ID"
    );

  const normalizedVendorId =
    normalizePositiveInteger(
      vendorId,
      "Vendor ID"
    );

  const normalizedRemarks =
    normalizeOptionalString(
      remarks,
      1000
    );

  const transactionResult =
    await database.transaction(
      async (connection) => {
        /*
        |--------------------------------------------------------------------------
        | Lock Booking and Vendor Request
        |--------------------------------------------------------------------------
        */

        const context =
          await getLockedVendorBookingContext(
            {
              bookingId:
                normalizedBookingId,

              vendorId:
                normalizedVendorId,

              allowedBookingStatuses:
                ACCEPTABLE_BOOKING_STATUSES,

              allowedRequestStatuses: [
                "pending"
              ],

              validateExpiry: true,

              validateNoVendor: true,

              requireVendorEligibility:
                true,

              requireAvailableDriver:
                true,

              requireAvailableVehicle:
                true,

              requireMinimumWalletBalance:
                true,

              actionName:
                "accepted"
            },
            connection
          );

        const {
          booking,
          vendorRequest,
          vendor
        } = context;

        /*
        |--------------------------------------------------------------------------
        | Resolve Final Fare
        |--------------------------------------------------------------------------
        | Direct acceptance mein vendor normally user offered fare accept karega.
        | Explicit final fare supplied ho to woh user offered fare ke equal hona
        | chahiye. Different fare ke liye counter-offer flow use hoga.
        |--------------------------------------------------------------------------
        */

        const bookingOfferedFare =
          normalizeFare(
            booking.user_offered_fare,
            "User offered fare"
          );

        const requestOfferedFare =
          normalizeFare(
            vendorRequest
              .user_offered_fare ??
              bookingOfferedFare,
            "Vendor request offered fare"
          );

        const resolvedFinalFare =
          finalFare === null ||
          finalFare === undefined ||
          finalFare === ""
            ? requestOfferedFare
            : normalizeFare(
                finalFare,
                "Final fare"
              );

        if (
          resolvedFinalFare !==
          requestOfferedFare
        ) {
          throw new AppError(
            "Direct booking acceptance must use the user's offered fare. Use counter offer for a different fare.",
            422,
            "DIRECT_ACCEPTANCE_FARE_MISMATCH",
            {
              user_offered_fare:
                requestOfferedFare,

              submitted_final_fare:
                resolvedFinalFare
            }
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Atomic First Vendor Acceptance
        |--------------------------------------------------------------------------
        */

        const acceptanceResult =
          await bookingRepository
            .acceptVendorAtomically(
              {
                bookingId:
                  normalizedBookingId,

                vendorId:
                  normalizedVendorId,

                finalFare:
                  resolvedFinalFare
              },
              connection
            );

        if (
          !acceptanceResult ||
          acceptanceResult.affectedRows !==
            1
        ) {
          throw new AppError(
            "Booking is no longer available for acceptance",
            409,
            "BOOKING_ACCEPTANCE_RACE_LOST",
            {
              booking_id:
                normalizedBookingId,

              vendor_id:
                normalizedVendorId
            }
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Mark Winning Vendor Request
        |--------------------------------------------------------------------------
        */

        const acceptedRequestResult =
          await bookingVendorRequestRepository
            .markAccepted(
              {
                bookingId:
                  normalizedBookingId,

                vendorId:
                  normalizedVendorId
              },
              connection
            );

        if (
          !acceptedRequestResult ||
          acceptedRequestResult
            .affectedRows !== 1
        ) {
          throw new AppError(
            "Winning vendor request could not be marked as accepted",
            500,
            "VENDOR_REQUEST_ACCEPTANCE_FAILED",
            {
              booking_id:
                normalizedBookingId,

              vendor_id:
                normalizedVendorId
            }
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Mark Other Vendor Requests Lost
        |--------------------------------------------------------------------------
        */

        await bookingVendorRequestRepository
          .markOthersLost(
            {
              bookingId:
                normalizedBookingId,

              acceptedVendorId:
                normalizedVendorId
            },
            connection
          );

        /*
        |--------------------------------------------------------------------------
        | Booking Status History
        |--------------------------------------------------------------------------
        */

        await bookingStatusHistoryRepository
          .create(
            {
              bookingId:
                normalizedBookingId,

              oldStatus:
                booking.status,

              newStatus:
                "vendor_accepted",

              changedByType:
                "vendor",

              changedById:
                normalizedVendorId,

              remarks:
                normalizedRemarks ||
                "Vendor accepted booking at the user's offered fare"
            },
            connection
          );

        /*
        |--------------------------------------------------------------------------
        | Read Updated Booking
        |--------------------------------------------------------------------------
        */

        const updatedBooking =
          await bookingRepository
            .findById(
              normalizedBookingId,
              connection
            );

        if (!updatedBooking) {
          throw new AppError(
            "Accepted booking could not be fetched",
            500,
            "ACCEPTED_BOOKING_FETCH_FAILED"
          );
        }

        return {
          previousBooking:
            booking,

          booking:
            updatedBooking,

          vendor,

          finalFare:
            resolvedFinalFare
        };
      }
    );

  /*
  |--------------------------------------------------------------------------
  | Post-Commit Processing
  |--------------------------------------------------------------------------
  */

  const acceptedPayload =
    await processVendorAcceptedPostCommit(
      {
        booking:
          transactionResult
            .previousBooking,

        vendorId:
          normalizedVendorId,

        finalFare:
          transactionResult
            .finalFare
      }
    );

  logger.info(
    {
      bookingId:
        normalizedBookingId,

      bookingNumber:
        transactionResult
          .booking
          .booking_number,

      userId:
        transactionResult
          .booking
          .user_id,

      vendorId:
        normalizedVendorId,

      finalFare:
        transactionResult
          .finalFare
    },
    "Vendor accepted booking successfully"
  );

  return {
    booking: {
      id:
        Number(
          transactionResult
            .booking
            .id
        ),

      booking_number:
        transactionResult
          .booking
          .booking_number,

      user_id:
        Number(
          transactionResult
            .booking
            .user_id
        ),

      vendor_id:
        Number(
          transactionResult
            .booking
            .vendor_id
        ),

      service_id:
        Number(
          transactionResult
            .booking
            .service_id
        ),

      service_type:
        transactionResult
          .booking
          .service_type,

      vehicle_type_id:
        Number(
          transactionResult
            .booking
            .vehicle_type_id
        ),

      user_offered_fare:
        Number(
          transactionResult
            .booking
            .user_offered_fare
        ),

      final_fare:
        Number(
          transactionResult
            .booking
            .final_fare
        ),

      status:
        transactionResult
          .booking
          .status,

      accepted_at:
        transactionResult
          .booking
          .accepted_at,

      expires_at:
        transactionResult
          .booking
          .expires_at
    },

    vendor: {
      id:
        transactionResult
          .vendor
          ?.vendor_id ||
        normalizedVendorId,

      vendor_name:
        transactionResult
          .vendor
          ?.vendor_name ||
        null,

      mobile:
        transactionResult
          .vendor
          ?.mobile ||
        null,

      wallet_balance:
        transactionResult
          .vendor
          ?.wallet_balance ??
        null
    },

    realtime:
      acceptedPayload
  };
};

/*
|--------------------------------------------------------------------------
| Reject Booking
|--------------------------------------------------------------------------
| Vendor rejection booking ko cancel nahi karegi. Sirf us vendor ki request
| rejected hogi. Booking baqi eligible vendors ke liye available rahegi.
|--------------------------------------------------------------------------
*/

const rejectBooking = async ({
  bookingId,
  vendorId,
  remarks = null
}) => {
  const normalizedBookingId =
    normalizePositiveInteger(
      bookingId,
      "Booking ID"
    );

  const normalizedVendorId =
    normalizePositiveInteger(
      vendorId,
      "Vendor ID"
    );

  const normalizedRemarks =
    normalizeOptionalString(
      remarks,
      1000
    );

  const transactionResult =
    await database.transaction(
      async (connection) => {
        /*
        |--------------------------------------------------------------------------
        | Lock Booking and Vendor Request
        |--------------------------------------------------------------------------
        */

        const context =
          await getLockedVendorBookingContext(
            {
              bookingId:
                normalizedBookingId,

              vendorId:
                normalizedVendorId,

              allowedBookingStatuses:
                COUNTER_OFFER_ACCEPTABLE_STATUSES,

              allowedRequestStatuses: [
                "pending",
                "counter_offered"
              ],

              validateExpiry: true,

              validateNoVendor: true,

              requireVendorEligibility:
                false,

              actionName:
                "rejected"
            },
            connection
          );

        const {
          booking,
          vendorRequest
        } = context;

        /*
        |--------------------------------------------------------------------------
        | Mark Vendor Request Rejected
        |--------------------------------------------------------------------------
        */

        const rejectionResult =
          await bookingVendorRequestRepository
            .markRejected(
              {
                bookingId:
                  normalizedBookingId,

                vendorId:
                  normalizedVendorId
              },
              connection
            );

        if (
          !rejectionResult ||
          rejectionResult.affectedRows !==
            1
        ) {
          throw new AppError(
            "Vendor request could not be rejected",
            409,
            "VENDOR_REQUEST_REJECTION_FAILED",
            {
              booking_id:
                normalizedBookingId,

              vendor_id:
                normalizedVendorId,

              response_status:
                vendorRequest
                  .response_status
            }
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Check Remaining Vendor Responses
        |--------------------------------------------------------------------------
        */

        const pendingRequestCount =
          await bookingVendorRequestRepository
            .countPendingForBooking(
              normalizedBookingId,
              connection
            );

        const activeCounterOfferCount =
          await bookingVendorRequestRepository
            .countCounterOffersForBooking(
              normalizedBookingId,
              connection
            );

        /*
        |--------------------------------------------------------------------------
        | Restore Searching Status When Required
        |--------------------------------------------------------------------------
        | Agar booking counter_offer_pending thi aur jis vendor ne counter offer
        | diya tha usne request reject kar di, lekin aur pending vendors available
        | hain, booking searching_vendor status mein restore hogi.
        |--------------------------------------------------------------------------
        */

        let finalBookingStatus =
          booking.status;

        if (
          booking.status ===
            "counter_offer_pending" &&
          activeCounterOfferCount === 0 &&
          pendingRequestCount > 0
        ) {
          const restoreResult =
            await bookingRepository
              .restoreSearchingVendorStatus(
                normalizedBookingId,
                connection
              );

          if (
            restoreResult &&
            restoreResult.affectedRows ===
              1
          ) {
            finalBookingStatus =
              "searching_vendor";

            await bookingStatusHistoryRepository
              .create(
                {
                  bookingId:
                    normalizedBookingId,

                  oldStatus:
                    "counter_offer_pending",

                  newStatus:
                    "searching_vendor",

                  changedByType:
                    "vendor",

                  changedById:
                    normalizedVendorId,

                  remarks:
                    "Vendor rejected its response; booking restored for remaining vendors"
                },
                connection
              );
          }
        }

        /*
        |--------------------------------------------------------------------------
        | Rejection Audit Entry
        |--------------------------------------------------------------------------
        | Booking status unchanged ho sakta hai, magar vendor response audit trail
        | ke liye status history mein same-status entry record hogi.
        |--------------------------------------------------------------------------
        */

        await bookingStatusHistoryRepository
          .create(
            {
              bookingId:
                normalizedBookingId,

              oldStatus:
                finalBookingStatus,

              newStatus:
                finalBookingStatus,

              changedByType:
                "vendor",

              changedById:
                normalizedVendorId,

              remarks:
                normalizedRemarks ||
                "Vendor rejected booking request"
            },
            connection
          );

        const updatedBooking =
          await bookingRepository
            .findById(
              normalizedBookingId,
              connection
            );

        if (!updatedBooking) {
          throw new AppError(
            "Booking could not be fetched after vendor rejection",
            500,
            "BOOKING_FETCH_AFTER_REJECTION_FAILED"
          );
        }

        return {
          previousBooking:
            booking,

          booking:
            updatedBooking,

          pendingRequestCount,

          activeCounterOfferCount
        };
      }
    );

  const rejectedPayload =
    await processVendorRejectedPostCommit(
      {
        booking:
          transactionResult
            .booking,

        vendorId:
          normalizedVendorId,

        remarks:
          normalizedRemarks
      }
    );

  /*
  |--------------------------------------------------------------------------
  | Notify User/Admin About Search Continuation
  |--------------------------------------------------------------------------
  */

  if (
    isSocketInitialized()
  ) {
    await runPostCommitTask(
      "socket-search-continuation-after-rejection",
      async () => {
        const io = getIO();

        const payload = {
          booking_id:
            normalizedBookingId,

          booking_number:
            transactionResult
              .booking
              .booking_number,

          rejected_vendor_id:
            normalizedVendorId,

          status:
            transactionResult
              .booking
              .status,

          pending_vendor_requests:
            transactionResult
              .pendingRequestCount,

          active_counter_offers:
            transactionResult
              .activeCounterOfferCount,

          searching:
            transactionResult
              .pendingRequestCount >
              0 ||
            transactionResult
              .activeCounterOfferCount >
              0
        };

        emitToBooking({
          io,

          bookingId:
            normalizedBookingId,

          event:
            BOOKING_SOCKET_EVENTS
              .SEARCHING,

          data:
            payload
        });

        emitBookingEventToUser({
          io,

          userId:
            transactionResult
              .booking
              .user_id,

          event:
            BOOKING_SOCKET_EVENTS
              .SEARCHING,

          data:
            payload
        });

        return true;
      },
      {
        bookingId:
          normalizedBookingId,

        vendorId:
          normalizedVendorId
      }
    );
  }

  logger.info(
    {
      bookingId:
        normalizedBookingId,

      bookingNumber:
        transactionResult
          .booking
          .booking_number,

      vendorId:
        normalizedVendorId,

      bookingStatus:
        transactionResult
          .booking
          .status,

      pendingVendorRequests:
        transactionResult
          .pendingRequestCount,

      activeCounterOffers:
        transactionResult
          .activeCounterOfferCount
    },
    "Vendor rejected booking request successfully"
  );

  return {
    booking: {
      id:
        Number(
          transactionResult
            .booking
            .id
        ),

      booking_number:
        transactionResult
          .booking
          .booking_number,

      status:
        transactionResult
          .booking
          .status,

      expires_at:
        transactionResult
          .booking
          .expires_at
    },

    vendor_response: {
      vendor_id:
        normalizedVendorId,

      response_status:
        "rejected",

      remarks:
        normalizedRemarks
    },

       matching: {
      pending_vendor_requests:
        transactionResult
          .pendingRequestCount,

      active_counter_offers:
        transactionResult
          .activeCounterOfferCount,

      searching:
        transactionResult
          .pendingRequestCount >
          0 ||
        transactionResult
          .activeCounterOfferCount >
          0
    },

    realtime:
      rejectedPayload
  };
};

/*
|--------------------------------------------------------------------------
| Counter Offer Configuration
|--------------------------------------------------------------------------
*/

const DEFAULT_COUNTER_OFFER_EXPIRY_SECONDS =
  Number(
    process.env
      .COUNTER_OFFER_EXPIRY_SECONDS ||
      120
  );

const MINIMUM_COUNTER_OFFER_EXPIRY_SECONDS =
  30;

const MAXIMUM_COUNTER_OFFER_EXPIRY_SECONDS =
  600;

/*
|--------------------------------------------------------------------------
| Calculate Counter Offer Expiry
|--------------------------------------------------------------------------
*/

const calculateCounterOfferExpiry =
  () => {
    const configuredSeconds =
      Number(
        DEFAULT_COUNTER_OFFER_EXPIRY_SECONDS
      );

    const expirySeconds =
      Math.min(
        Math.max(
          Number.isFinite(
            configuredSeconds
          )
            ? configuredSeconds
            : 120,
          MINIMUM_COUNTER_OFFER_EXPIRY_SECONDS
        ),
        MAXIMUM_COUNTER_OFFER_EXPIRY_SECONDS
      );

    const expiresAt =
      new Date();

    expiresAt.setSeconds(
      expiresAt.getSeconds() +
        expirySeconds
    );

    return expiresAt;
  };

/*
|--------------------------------------------------------------------------
| Build Counter Offer Payload
|--------------------------------------------------------------------------
*/

const buildCounterOfferPayload = ({
  counterOffer,
  booking,
  vendorId,
  amount
}) => {
  return {
    counter_offer_id:
      Number(
        counterOffer.id
      ),

    booking_id:
      Number(
        booking.id
      ),

    booking_number:
      booking.booking_number,

    user_id:
      Number(
        booking.user_id
      ),

    vendor_id:
      Number(
        vendorId
      ),

    service_id:
      Number(
        booking.service_id
      ),

    service_type:
      booking.service_type,

    vehicle_type_id:
      Number(
        booking.vehicle_type_id
      ),

    user_offered_fare:
      Number(
        booking.user_offered_fare
      ),

    counter_offer_amount:
      Number(amount),

    status:
      counterOffer.status,

    booking_status:
      "counter_offer_pending",

    expires_at:
      counterOffer.expires_at,

    created_at:
      counterOffer.created_at
  };
};

/*
|--------------------------------------------------------------------------
| Process Counter Offer Post-Commit Tasks
|--------------------------------------------------------------------------
*/

const processCounterOfferPostCommit =
  async ({
    booking,
    counterOffer,
    vendorId,
    amount
  }) => {
    const payload =
      buildCounterOfferPayload({
        counterOffer,
        booking,
        vendorId,
        amount
      });

    /*
    |--------------------------------------------------------------------------
    | Schedule Counter Offer Expiry
    |--------------------------------------------------------------------------
    */

    await runPostCommitTask(
      "schedule-counter-offer-expiry",
      () =>
        scheduleCounterOfferExpiry({
          counterOfferId:
            counterOffer.id,

          bookingId:
            booking.id,

          vendorId,

          expiresAt:
            counterOffer.expires_at
        }),
      {
        bookingId:
          booking.id,

        counterOfferId:
          counterOffer.id,

        vendorId
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Queue User Notification
    |--------------------------------------------------------------------------
    */

    await runPostCommitTask(
      "queue-counter-offer-notification",
      () =>
        queueCounterOfferNotification({
          bookingId:
            booking.id,

          counterOfferId:
            counterOffer.id,

          userId:
            booking.user_id,

          vendorId,

          amount,

          expiresAt:
            counterOffer.expires_at,

          counterOffer:
            payload
        }),
      {
        bookingId:
          booking.id,

        counterOfferId:
          counterOffer.id,

        vendorId
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Queue Booking Status Notification
    |--------------------------------------------------------------------------
    */

    await runPostCommitTask(
      "queue-counter-offer-status-notification",
      () =>
        queueBookingStatusNotification({
          bookingId:
            booking.id,

          previousStatus:
            booking.status,

          status:
            "counter_offer_pending",

          userId:
            booking.user_id,

          vendorId,

          driverId:
            null,

          remarks:
            "Vendor submitted a counter offer"
        }),
      {
        bookingId:
          booking.id,

        counterOfferId:
          counterOffer.id,

        vendorId
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Socket.IO Events
    |--------------------------------------------------------------------------
    */

    if (
      isSocketInitialized()
    ) {
      await runPostCommitTask(
        "socket-counter-offer-created",
        async () => {
          const io = getIO();

          emitToBooking({
            io,

            bookingId:
              booking.id,

            event:
              BOOKING_SOCKET_EVENTS
                .COUNTER_OFFER_CREATED,

            data:
              payload
          });

          emitBookingEventToUser({
            io,

            userId:
              booking.user_id,

            event:
              BOOKING_SOCKET_EVENTS
                .COUNTER_OFFER_CREATED,

            data:
              payload
          });

          emitBookingEventToVendor({
            io,

            vendorId,

            event:
              BOOKING_SOCKET_EVENTS
                .COUNTER_OFFER_CREATED,

            data:
              payload
          });

          emitBookingEventToAdmins({
            io,

            event:
              BOOKING_SOCKET_EVENTS
                .COUNTER_OFFER_CREATED,

            data:
              payload
          });

          return true;
        },
        {
          bookingId:
            booking.id,

          counterOfferId:
            counterOffer.id,

          vendorId
        }
      );
    }

    return payload;
  };

/*
|--------------------------------------------------------------------------
| Create Counter Offer
|--------------------------------------------------------------------------
| Vendor user ke offered fare se different amount propose karega.
|
| Transaction:
| 1. Booking row lock
| 2. Vendor request row lock
| 3. Vendor eligibility verify
| 4. Existing pending offer check
| 5. Counter offer insert
| 6. Vendor request counter_offered
| 7. Booking counter_offer_pending
| 8. Status history insert
| 9. Commit
| 10. Queue, expiry and Socket.IO
|--------------------------------------------------------------------------
*/

const createCounterOffer = async ({
  bookingId,
  vendorId,
  counterFare,
  remarks = null
}) => {
  const normalizedBookingId =
    normalizePositiveInteger(
      bookingId,
      "Booking ID"
    );

  const normalizedVendorId =
    normalizePositiveInteger(
      vendorId,
      "Vendor ID"
    );

  const normalizedCounterFare =
    normalizeFare(
      counterFare,
      "Counter offer fare"
    );

  const normalizedRemarks =
    normalizeOptionalString(
      remarks,
      1000
    );

  const transactionResult =
    await database.transaction(
      async (connection) => {
        /*
        |--------------------------------------------------------------------------
        | Lock Booking and Vendor Request
        |--------------------------------------------------------------------------
        */

        const context =
          await getLockedVendorBookingContext(
            {
              bookingId:
                normalizedBookingId,

              vendorId:
                normalizedVendorId,

              allowedBookingStatuses:
                COUNTER_OFFER_ACCEPTABLE_STATUSES,

              allowedRequestStatuses: [
                "pending"
              ],

              validateExpiry: true,

              validateNoVendor: true,

              requireVendorEligibility:
                true,

              requireAvailableDriver:
                true,

              requireAvailableVehicle:
                true,

              requireMinimumWalletBalance:
                true,

              actionName:
                "counter offered"
            },
            connection
          );

        const {
          booking,
          vendorRequest,
          vendor
        } = context;

        /*
        |--------------------------------------------------------------------------
        | Validate Counter Fare
        |--------------------------------------------------------------------------
        */

        const userOfferedFare =
          normalizeFare(
            vendorRequest
              .user_offered_fare ??
              booking
                .user_offered_fare,
            "User offered fare"
          );

        if (
          normalizedCounterFare ===
          userOfferedFare
        ) {
          throw new AppError(
            "Counter offer must be different from the user's offered fare",
            422,
            "COUNTER_OFFER_SAME_AS_USER_FARE",
            {
              user_offered_fare:
                userOfferedFare,

              counter_offer_fare:
                normalizedCounterFare
            }
          );
        }

        const maximumCounterOfferMultiplier =
          Number(
            process.env
              .MAX_COUNTER_OFFER_MULTIPLIER ||
              3
          );

        const maximumAllowedFare =
          Number(
            (
              userOfferedFare *
              maximumCounterOfferMultiplier
            ).toFixed(2)
          );

        if (
          normalizedCounterFare >
          maximumAllowedFare
        ) {
          throw new AppError(
            "Counter offer exceeds the maximum allowed amount",
            422,
            "COUNTER_OFFER_TOO_HIGH",
            {
              user_offered_fare:
                userOfferedFare,

              maximum_allowed_fare:
                maximumAllowedFare,

              submitted_counter_offer:
                normalizedCounterFare
            }
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Prevent Duplicate Pending Offer
        |--------------------------------------------------------------------------
        */

        const existingCounterOffer =
          await counterOfferRepository
            .findPendingByBookingAndVendorForUpdate(
              {
                bookingId:
                  normalizedBookingId,

                vendorId:
                  normalizedVendorId
              },
              connection
            );

        if (existingCounterOffer) {
          throw new AppError(
            "Vendor already has a pending counter offer for this booking",
            409,
            "PENDING_COUNTER_OFFER_ALREADY_EXISTS",
            {
              booking_id:
                normalizedBookingId,

              vendor_id:
                normalizedVendorId,

              counter_offer_id:
                Number(
                  existingCounterOffer.id
                ),

              expires_at:
                existingCounterOffer
                  .expires_at
            }
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Calculate Expiry
        |--------------------------------------------------------------------------
        */

        const expiresAt =
          calculateCounterOfferExpiry();

        /*
        |--------------------------------------------------------------------------
        | Create Counter Offer
        |--------------------------------------------------------------------------
        */

        const counterOffer =
          await counterOfferRepository
            .create(
              {
                bookingId:
                  normalizedBookingId,

                vendorId:
                  normalizedVendorId,

                userId:
                  booking.user_id,

                offeredBy:
                  "vendor",

                amount:
                  normalizedCounterFare,

                status:
                  "pending",

                expiresAt
              },
              connection
            );

        if (!counterOffer) {
          throw new AppError(
            "Counter offer could not be created",
            500,
            "COUNTER_OFFER_CREATION_FAILED"
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Update Vendor Request
        |--------------------------------------------------------------------------
        */

        const vendorRequestUpdate =
          await bookingVendorRequestRepository
            .markCounterOffered(
              {
                bookingId:
                  normalizedBookingId,

                vendorId:
                  normalizedVendorId,

                counterFare:
                  normalizedCounterFare,

                temporaryReservedUntil:
                  expiresAt
              },
              connection
            );

        if (
          !vendorRequestUpdate ||
          vendorRequestUpdate
            .affectedRows !== 1
        ) {
          throw new AppError(
            "Vendor booking request could not be updated with counter offer",
            500,
            "VENDOR_REQUEST_COUNTER_OFFER_UPDATE_FAILED",
            {
              booking_id:
                normalizedBookingId,

              vendor_id:
                normalizedVendorId
            }
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Update Booking Status
        |--------------------------------------------------------------------------
        */

        let bookingStatusChanged =
          false;

        if (
          booking.status ===
          "searching_vendor"
        ) {
          const statusUpdate =
            await bookingRepository
              .markCounterOfferPending(
                normalizedBookingId,
                connection
              );

          if (
            !statusUpdate ||
            statusUpdate.affectedRows !==
              1
          ) {
            throw new AppError(
              "Booking could not be moved to counter offer pending status",
              409,
              "BOOKING_COUNTER_OFFER_STATUS_UPDATE_FAILED",
              {
                booking_id:
                  normalizedBookingId
              }
            );
          }

          bookingStatusChanged =
            true;
        }

        /*
        |--------------------------------------------------------------------------
        | Status History
        |--------------------------------------------------------------------------
        */

        await bookingStatusHistoryRepository
          .create(
            {
              bookingId:
                normalizedBookingId,

              oldStatus:
                booking.status,

              newStatus:
                "counter_offer_pending",

              changedByType:
                "vendor",

              changedById:
                normalizedVendorId,

              remarks:
                normalizedRemarks ||
                `Vendor submitted counter offer of ${normalizedCounterFare}`
            },
            connection
          );

        /*
        |--------------------------------------------------------------------------
        | Fetch Updated Booking
        |--------------------------------------------------------------------------
        */

        const updatedBooking =
          await bookingRepository
            .findById(
              normalizedBookingId,
              connection
            );

        if (!updatedBooking) {
          throw new AppError(
            "Booking could not be fetched after counter offer",
            500,
            "BOOKING_FETCH_AFTER_COUNTER_OFFER_FAILED"
          );
        }

        return {
          previousBooking:
            booking,

          booking:
            updatedBooking,

          vendorRequest,

          vendor,

          counterOffer,

          counterFare:
            normalizedCounterFare,

          bookingStatusChanged
        };
      }
    );

  /*
  |--------------------------------------------------------------------------
  | Post-Commit Processing
  |--------------------------------------------------------------------------
  */

  const realtimePayload =
    await processCounterOfferPostCommit(
      {
        booking:
          transactionResult
            .previousBooking,

        counterOffer:
          transactionResult
            .counterOffer,

        vendorId:
          normalizedVendorId,

        amount:
          transactionResult
            .counterFare
      }
    );

  logger.info(
    {
      bookingId:
        normalizedBookingId,

      bookingNumber:
        transactionResult
          .booking
          .booking_number,

      vendorId:
        normalizedVendorId,

      counterOfferId:
        transactionResult
          .counterOffer
          .id,

      userOfferedFare:
        transactionResult
          .booking
          .user_offered_fare,

      counterOfferFare:
        transactionResult
          .counterFare,

      expiresAt:
        transactionResult
          .counterOffer
          .expires_at
    },
    "Vendor counter offer created successfully"
  );

  return {
    booking: {
      id:
        Number(
          transactionResult
            .booking
            .id
        ),

      booking_number:
        transactionResult
          .booking
          .booking_number,

      user_id:
        Number(
          transactionResult
            .booking
            .user_id
        ),

      service_type:
        transactionResult
          .booking
          .service_type,

      user_offered_fare:
        Number(
          transactionResult
            .booking
            .user_offered_fare
        ),

      status:
        transactionResult
          .booking
          .status,

      expires_at:
        transactionResult
          .booking
          .expires_at
    },

    counter_offer: {
      id:
        Number(
          transactionResult
            .counterOffer
            .id
        ),

      vendor_id:
        normalizedVendorId,

      amount:
        Number(
          transactionResult
            .counterOffer
            .amount
        ),

      status:
        transactionResult
          .counterOffer
          .status,

      expires_at:
        transactionResult
          .counterOffer
          .expires_at,

      created_at:
        transactionResult
          .counterOffer
          .created_at
    },

    vendor: {
      id:
        transactionResult
          .vendor
          ?.vendor_id ||
        normalizedVendorId,

      vendor_name:
        transactionResult
          .vendor
          ?.vendor_name ||
        null,

      mobile:
        transactionResult
          .vendor
          ?.mobile ||
        null
    },

    realtime:
      realtimePayload
  };
}

/*
|--------------------------------------------------------------------------
| Build Accepted Counter Offer Payload
|--------------------------------------------------------------------------
*/

const buildAcceptedCounterOfferPayload = ({
  booking,
  counterOffer,
  vendorId,
  userId,
  finalFare
}) => {
  return {
    booking_id:
      Number(booking.id),

    booking_number:
      booking.booking_number,

    counter_offer_id:
      Number(counterOffer.id),

    user_id:
      Number(userId),

    vendor_id:
      Number(vendorId),

    service_id:
      Number(booking.service_id),

    service_type:
      booking.service_type,

    vehicle_type_id:
      Number(
        booking.vehicle_type_id
      ),

    user_offered_fare:
      Number(
        booking.user_offered_fare
      ),

    final_fare:
      Number(finalFare),

    counter_offer_status:
      "accepted",

    booking_status:
      "vendor_accepted",

    accepted_at:
      new Date().toISOString()
  };
};

/*
|--------------------------------------------------------------------------
| Process Accepted Counter Offer Post-Commit
|--------------------------------------------------------------------------
*/

const processAcceptedCounterOfferPostCommit =
  async ({
    previousBooking,
    booking,
    counterOffer,
    userId,
    vendorId,
    finalFare
  }) => {
    const payload =
      buildAcceptedCounterOfferPayload({
        booking,
        counterOffer,
        vendorId,
        userId,
        finalFare
      });

    /*
    |--------------------------------------------------------------------------
    | Cancel Counter Offer Expiry
    |--------------------------------------------------------------------------
    */

    await runPostCommitTask(
      "cancel-counter-offer-expiry",
      () =>
        cancelCounterOfferExpiry(
          counterOffer.id
        ),
      {
        bookingId:
          booking.id,

        counterOfferId:
          counterOffer.id,

        vendorId
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Cancel Main Booking Expiry
    |--------------------------------------------------------------------------
    */

    await runPostCommitTask(
      "cancel-booking-expiry-after-counter-offer-acceptance",
      () =>
        cancelBookingExpiry(
          booking.id
        ),
      {
        bookingId:
          booking.id,

        counterOfferId:
          counterOffer.id,

        vendorId
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Queue Counter Offer Accepted Notification
    |--------------------------------------------------------------------------
    */

    await runPostCommitTask(
      "queue-counter-offer-accepted-notification",
      () =>
        queueCounterOfferAcceptedNotification({
          bookingId:
            booking.id,

          counterOfferId:
            counterOffer.id,

          vendorId,

          userId,

          finalFare
        }),
      {
        bookingId:
          booking.id,

        counterOfferId:
          counterOffer.id,

        vendorId,
        userId
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Queue Vendor Accepted Notification for User
    |--------------------------------------------------------------------------
    */

    await runPostCommitTask(
      "queue-vendor-accepted-after-counter-offer",
      () =>
        queueVendorAcceptedNotification({
          bookingId:
            booking.id,

          userId,

          vendorId,

          finalFare,

          booking:
            payload
        }),
      {
        bookingId:
          booking.id,

        counterOfferId:
          counterOffer.id,

        vendorId,
        userId
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Queue Booking Status Notification
    |--------------------------------------------------------------------------
    */

    await runPostCommitTask(
      "queue-counter-offer-accepted-status-notification",
      () =>
        queueBookingStatusNotification({
          bookingId:
            booking.id,

          previousStatus:
            previousBooking.status,

          status:
            "vendor_accepted",

          userId,

          vendorId,

          driverId:
            null,

          remarks:
            "User accepted vendor counter offer"
        }),
      {
        bookingId:
          booking.id,

        counterOfferId:
          counterOffer.id,

        vendorId,
        userId
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Socket Events
    |--------------------------------------------------------------------------
    */

    if (
      isSocketInitialized()
    ) {
      await runPostCommitTask(
        "socket-counter-offer-accepted-events",
        async () => {
          const io = getIO();

          emitToBooking({
            io,

            bookingId:
              booking.id,

            event:
              BOOKING_SOCKET_EVENTS
                .COUNTER_OFFER_ACCEPTED,

            data:
              payload
          });

          emitBookingEventToUser({
            io,

            userId,

            event:
              BOOKING_SOCKET_EVENTS
                .COUNTER_OFFER_ACCEPTED,

            data:
              payload
          });

          emitBookingEventToVendor({
            io,

            vendorId,

            event:
              BOOKING_SOCKET_EVENTS
                .COUNTER_OFFER_ACCEPTED,

            data:
              payload
          });

          emitBookingEventToAdmins({
            io,

            event:
              BOOKING_SOCKET_EVENTS
                .COUNTER_OFFER_ACCEPTED,

            data:
              payload
          });

          emitToBooking({
            io,

            bookingId:
              booking.id,

            event:
              BOOKING_SOCKET_EVENTS
                .VENDOR_ACCEPTED,

            data:
              payload
          });

          return true;
        },
        {
          bookingId:
            booking.id,

          counterOfferId:
            counterOffer.id,

          vendorId,
          userId
        }
      );
    }

    return payload;
  };

/*
|--------------------------------------------------------------------------
| Accept Counter Offer by User
|--------------------------------------------------------------------------
| Transaction flow:
|
| 1. Counter offer row lock
| 2. Booking row lock
| 3. User ownership validation
| 4. Booking and counter-offer expiry validation
| 5. Atomic booking acceptance
| 6. Counter offer accepted
| 7. Winning vendor request accepted
| 8. Other vendor requests lost
| 9. Other pending counter offers rejected
| 10. Booking history
| 11. Commit
| 12. Queue and Socket.IO events
|--------------------------------------------------------------------------
*/

const acceptCounterOfferByUser =
  async ({
    counterOfferId,
    userId,
    remarks = null
  }) => {
    const normalizedCounterOfferId =
      normalizePositiveInteger(
        counterOfferId,
        "Counter offer ID"
      );

    const normalizedUserId =
      normalizePositiveInteger(
        userId,
        "User ID"
      );

    const normalizedRemarks =
      normalizeOptionalString(
        remarks,
        1000
      );

    const transactionResult =
      await database.transaction(
        async (connection) => {
          /*
          |--------------------------------------------------------------------------
          | Lock Counter Offer
          |--------------------------------------------------------------------------
          */

          const counterOffer =
            await counterOfferRepository
              .findByIdForUpdate(
                normalizedCounterOfferId,
                connection
              );

          if (!counterOffer) {
            throw new AppError(
              "Counter offer not found",
              404,
              "COUNTER_OFFER_NOT_FOUND",
              {
                counter_offer_id:
                  normalizedCounterOfferId
              }
            );
          }

          if (
            Number(
              counterOffer.user_id
            ) !== normalizedUserId
          ) {
            throw new AppError(
              "You are not authorized to respond to this counter offer",
              403,
              "COUNTER_OFFER_ACCESS_DENIED",
              {
                counter_offer_id:
                  normalizedCounterOfferId,

                user_id:
                  normalizedUserId
              }
            );
          }

          if (
            counterOffer.status !==
            "pending"
          ) {
            throw new AppError(
              "Counter offer has already been processed",
              409,
              "COUNTER_OFFER_ALREADY_PROCESSED",
              {
                counter_offer_id:
                  normalizedCounterOfferId,

                status:
                  counterOffer.status
              }
            );
          }

          const counterOfferExpiry =
            new Date(
              counterOffer.expires_at
            ).getTime();

          if (
            Number.isNaN(
              counterOfferExpiry
            ) ||
            counterOfferExpiry <=
              Date.now()
          ) {
            await counterOfferRepository
              .markExpired(
                normalizedCounterOfferId,
                connection
              );

            throw new AppError(
              "Counter offer has expired",
              409,
              "COUNTER_OFFER_EXPIRED",
              {
                counter_offer_id:
                  normalizedCounterOfferId,

                expires_at:
                  counterOffer
                    .expires_at
              }
            );
          }

          const bookingId =
            normalizePositiveInteger(
              counterOffer.booking_id,
              "Booking ID"
            );

          const vendorId =
            normalizePositiveInteger(
              counterOffer.vendor_id,
              "Vendor ID"
            );

          /*
          |--------------------------------------------------------------------------
          | Lock Booking
          |--------------------------------------------------------------------------
          */

          const booking =
            requireBooking(
              await bookingRepository
                .findByIdForUpdate(
                  bookingId,
                  connection
                )
            );

          if (
            Number(booking.user_id) !==
            normalizedUserId
          ) {
            throw new AppError(
              "You are not authorized to accept this counter offer",
              403,
              "BOOKING_ACCESS_DENIED",
              {
                booking_id:
                  bookingId,

                user_id:
                  normalizedUserId
              }
            );
          }

          ensureBookingNotTerminal(
            booking
          );

          ensureBookingStatusAllowed(
            booking,
            COUNTER_OFFER_ACCEPTABLE_STATUSES,
            "accepted through counter offer"
          );

          ensureBookingNotExpired(
            booking
          );

          ensureBookingHasNoVendor(
            booking
          );

          /*
          |--------------------------------------------------------------------------
          | Lock Vendor Request
          |--------------------------------------------------------------------------
          */

          const vendorRequest =
            requireVendorRequest(
              await bookingVendorRequestRepository
                .findByBookingAndVendorForUpdate(
                  {
                    bookingId,

                    vendorId
                  },
                  connection
                ),
              {
                bookingId,
                vendorId
              }
            );

          ensureVendorRequestActionable(
            vendorRequest,
            [
              "counter_offered"
            ]
          );

          /*
          |--------------------------------------------------------------------------
          | Ensure Offer Matches Vendor Request
          |--------------------------------------------------------------------------
          */

          const requestCounterFare =
            normalizeFare(
              vendorRequest
                .vendor_counter_fare,
              "Vendor request counter fare"
            );

          const counterOfferFare =
            normalizeFare(
              counterOffer.amount,
              "Counter offer amount"
            );

          if (
            requestCounterFare !==
            counterOfferFare
          ) {
            throw new AppError(
              "Counter offer amount does not match the vendor request",
              409,
              "COUNTER_OFFER_AMOUNT_MISMATCH",
              {
                counter_offer_id:
                  normalizedCounterOfferId,

                counter_offer_amount:
                  counterOfferFare,

                vendor_request_amount:
                  requestCounterFare
              }
            );
          }

          /*
          |--------------------------------------------------------------------------
          | Final Vendor Eligibility Check
          |--------------------------------------------------------------------------
          */

          const vendor =
            await validateVendorEligibility(
              {
                booking,

                vendorId,

                requireAvailableDriver:
                  true,

                requireAvailableVehicle:
                  true,

                requireMinimumWalletBalance:
                  true
              },
              connection
            );

          /*
          |--------------------------------------------------------------------------
          | Atomic Booking Acceptance
          |--------------------------------------------------------------------------
          */

          const bookingAcceptanceResult =
            await bookingRepository
              .acceptCounterOfferAtomically(
                {
                  bookingId,

                  vendorId,

                  finalFare:
                    counterOfferFare
                },
                connection
              );

          if (
            !bookingAcceptanceResult ||
            bookingAcceptanceResult
              .affectedRows !== 1
          ) {
            throw new AppError(
              "Booking is no longer available for this counter offer",
              409,
              "COUNTER_OFFER_ACCEPTANCE_RACE_LOST",
              {
                booking_id:
                  bookingId,

                counter_offer_id:
                  normalizedCounterOfferId,

                vendor_id:
                  vendorId
              }
            );
          }

          /*
          |--------------------------------------------------------------------------
          | Mark Counter Offer Accepted
          |--------------------------------------------------------------------------
          */

          const counterOfferAcceptResult =
            await counterOfferRepository
              .markAccepted(
                normalizedCounterOfferId,
                connection
              );

          if (
            !counterOfferAcceptResult ||
            counterOfferAcceptResult
              .affectedRows !== 1
          ) {
            throw new AppError(
              "Counter offer could not be marked as accepted",
              500,
              "COUNTER_OFFER_ACCEPTANCE_UPDATE_FAILED",
              {
                counter_offer_id:
                  normalizedCounterOfferId
              }
            );
          }

          /*
          |--------------------------------------------------------------------------
          | Mark Winning Vendor Request
          |--------------------------------------------------------------------------
          */

          const vendorRequestResult =
            await bookingVendorRequestRepository
              .markUserAccepted(
                {
                  bookingId,

                  vendorId
                },
                connection
              );

          if (
            !vendorRequestResult ||
            vendorRequestResult
              .affectedRows !== 1
          ) {
            throw new AppError(
              "Winning vendor request could not be marked as accepted",
              500,
              "VENDOR_COUNTER_OFFER_ACCEPTANCE_FAILED",
              {
                booking_id:
                  bookingId,

                vendor_id:
                  vendorId
              }
            );
          }

          /*
          |--------------------------------------------------------------------------
          | Mark Other Vendor Requests Lost
          |--------------------------------------------------------------------------
          */

          await bookingVendorRequestRepository
            .markOthersLost(
              {
                bookingId,

                acceptedVendorId:
                  vendorId
              },
              connection
            );

          /*
          |--------------------------------------------------------------------------
          | Reject Other Pending Counter Offers
          |--------------------------------------------------------------------------
          */

          await counterOfferRepository
            .rejectOtherPendingByBookingId(
              {
                bookingId,

                acceptedCounterOfferId:
                  normalizedCounterOfferId
              },
              connection
            );

          /*
          |--------------------------------------------------------------------------
          | Status History
          |--------------------------------------------------------------------------
          */

          await bookingStatusHistoryRepository
            .create(
              {
                bookingId,

                oldStatus:
                  booking.status,

                newStatus:
                  "vendor_accepted",

                changedByType:
                  "user",

                changedById:
                  normalizedUserId,

                remarks:
                  normalizedRemarks ||
                  `User accepted vendor counter offer of ${counterOfferFare}`
              },
              connection
            );

          /*
          |--------------------------------------------------------------------------
          | Fetch Updated Booking
          |--------------------------------------------------------------------------
          */

          const updatedBooking =
            await bookingRepository
              .findById(
                bookingId,
                connection
              );

          if (!updatedBooking) {
            throw new AppError(
              "Booking could not be fetched after counter offer acceptance",
              500,
              "BOOKING_FETCH_AFTER_COUNTER_OFFER_ACCEPTANCE_FAILED"
            );
          }

          const updatedCounterOffer =
            await counterOfferRepository
              .findById(
                normalizedCounterOfferId,
                connection
              );

          if (!updatedCounterOffer) {
            throw new AppError(
              "Accepted counter offer could not be fetched",
              500,
              "ACCEPTED_COUNTER_OFFER_FETCH_FAILED"
            );
          }

          return {
            previousBooking:
              booking,

            booking:
              updatedBooking,

            counterOffer:
              updatedCounterOffer,

            vendor,

            vendorId,

            finalFare:
              counterOfferFare
          };
        }
      );

    /*
    |--------------------------------------------------------------------------
    | Post-Commit Processing
    |--------------------------------------------------------------------------
    */

    const realtimePayload =
      await processAcceptedCounterOfferPostCommit(
        {
          previousBooking:
            transactionResult
              .previousBooking,

          booking:
            transactionResult
              .booking,

          counterOffer:
            transactionResult
              .counterOffer,

          userId:
            normalizedUserId,

          vendorId:
            transactionResult
              .vendorId,

          finalFare:
            transactionResult
              .finalFare
        }
      );

    logger.info(
      {
        bookingId:
          transactionResult
            .booking
            .id,

        bookingNumber:
          transactionResult
            .booking
            .booking_number,

        counterOfferId:
          normalizedCounterOfferId,

        userId:
          normalizedUserId,

        vendorId:
          transactionResult
            .vendorId,

        finalFare:
          transactionResult
            .finalFare
      },
      "User accepted vendor counter offer successfully"
    );

    return {
      booking: {
        id:
          Number(
            transactionResult
              .booking
              .id
          ),

        booking_number:
          transactionResult
            .booking
            .booking_number,

        user_id:
          Number(
            transactionResult
              .booking
              .user_id
          ),

        vendor_id:
          Number(
            transactionResult
              .booking
              .vendor_id
          ),

        service_id:
          Number(
            transactionResult
              .booking
              .service_id
          ),

        service_type:
          transactionResult
            .booking
            .service_type,

        vehicle_type_id:
          Number(
            transactionResult
              .booking
              .vehicle_type_id
          ),

        user_offered_fare:
          Number(
            transactionResult
              .booking
              .user_offered_fare
          ),

        final_fare:
          Number(
            transactionResult
              .booking
              .final_fare
          ),

        status:
          transactionResult
            .booking
            .status,

        accepted_at:
          transactionResult
            .booking
            .accepted_at
      },

      counter_offer: {
        id:
          Number(
            transactionResult
              .counterOffer
              .id
          ),

        vendor_id:
          Number(
            transactionResult
              .counterOffer
              .vendor_id
          ),

        amount:
          Number(
            transactionResult
              .counterOffer
              .amount
          ),

        status:
          transactionResult
            .counterOffer
            .status,

        responded_at:
          transactionResult
            .counterOffer
            .responded_at
      },

      vendor: {
        id:
          transactionResult
            .vendor
            ?.vendor_id ||
          transactionResult
            .vendorId,

        vendor_name:
          transactionResult
            .vendor
            ?.vendor_name ||
          null,

        mobile:
          transactionResult
            .vendor
            ?.mobile ||
          null,

        wallet_balance:
          transactionResult
            .vendor
            ?.wallet_balance ??
          null
      },

            realtime:
        realtimePayload
    };
  };

/*
|--------------------------------------------------------------------------
| Build Rejected Counter Offer Payload
|--------------------------------------------------------------------------
*/

const buildRejectedCounterOfferPayload = ({
  booking,
  counterOffer,
  userId,
  vendorId,
  finalBookingStatus,
  remarks = null
}) => {
  return {
    booking_id:
      Number(booking.id),

    booking_number:
      booking.booking_number,

    counter_offer_id:
      Number(counterOffer.id),

    user_id:
      Number(userId),

    vendor_id:
      Number(vendorId),

    service_id:
      Number(booking.service_id),

    service_type:
      booking.service_type,

    vehicle_type_id:
      Number(
        booking.vehicle_type_id
      ),

    user_offered_fare:
      Number(
        booking.user_offered_fare
      ),

    counter_offer_amount:
      Number(counterOffer.amount),

    counter_offer_status:
      "rejected",

    booking_status:
      finalBookingStatus,

    remarks,

    responded_at:
      new Date().toISOString()
  };
};

/*
|--------------------------------------------------------------------------
| Process Rejected Counter Offer Post-Commit
|--------------------------------------------------------------------------
*/

const processRejectedCounterOfferPostCommit =
  async ({
    previousBooking,
    booking,
    counterOffer,
    userId,
    vendorId,
    finalBookingStatus,
    remarks = null
  }) => {
    const payload =
      buildRejectedCounterOfferPayload({
        booking,
        counterOffer,
        userId,
        vendorId,
        finalBookingStatus,
        remarks
      });

    /*
    |--------------------------------------------------------------------------
    | Cancel Counter Offer Expiry Job
    |--------------------------------------------------------------------------
    */

    await runPostCommitTask(
      "cancel-rejected-counter-offer-expiry",
      () =>
        cancelCounterOfferExpiry(
          counterOffer.id
        ),
      {
        bookingId:
          booking.id,

        counterOfferId:
          counterOffer.id,

        vendorId,
        userId
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Queue Counter Offer Rejected Notification
    |--------------------------------------------------------------------------
    */

    await runPostCommitTask(
      "queue-counter-offer-rejected-notification",
      () =>
        queueCounterOfferRejectedNotification({
          bookingId:
            booking.id,

          counterOfferId:
            counterOffer.id,

          userId,

          vendorId,

          amount:
            Number(
              counterOffer.amount
            ),

          bookingStatus:
            finalBookingStatus,

          remarks,

          counterOffer:
            payload
        }),
      {
        bookingId:
          booking.id,

        counterOfferId:
          counterOffer.id,

        vendorId,
        userId
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Queue Status Notification When Booking Status Changed
    |--------------------------------------------------------------------------
    */

    if (
      previousBooking.status !==
      finalBookingStatus
    ) {
      await runPostCommitTask(
        "queue-status-after-counter-offer-rejection",
        () =>
          queueBookingStatusNotification({
            bookingId:
              booking.id,

            previousStatus:
              previousBooking.status,

            status:
              finalBookingStatus,

            userId,

            vendorId:
              null,

            driverId:
              null,

            remarks:
              "Counter offer rejected; vendor search resumed"
          }),
        {
          bookingId:
            booking.id,

          counterOfferId:
            counterOffer.id,

          vendorId,
          userId
        }
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Socket.IO Events
    |--------------------------------------------------------------------------
    */

    if (
      isSocketInitialized()
    ) {
      await runPostCommitTask(
        "socket-counter-offer-rejected-events",
        async () => {
          const io = getIO();

          emitToBooking({
            io,

            bookingId:
              booking.id,

            event:
              BOOKING_SOCKET_EVENTS
                .COUNTER_OFFER_REJECTED,

            data:
              payload
          });

          emitBookingEventToUser({
            io,

            userId,

            event:
              BOOKING_SOCKET_EVENTS
                .COUNTER_OFFER_REJECTED,

            data:
              payload
          });

          emitBookingEventToVendor({
            io,

            vendorId,

            event:
              BOOKING_SOCKET_EVENTS
                .COUNTER_OFFER_REJECTED,

            data:
              payload
          });

          emitBookingEventToAdmins({
            io,

            event:
              BOOKING_SOCKET_EVENTS
                .COUNTER_OFFER_REJECTED,

            data:
              payload
          });

          if (
            finalBookingStatus ===
            "searching_vendor"
          ) {
            const searchingPayload = {
              booking_id:
                Number(booking.id),

              booking_number:
                booking.booking_number,

              status:
                "searching_vendor",

              rejected_counter_offer_id:
                Number(
                  counterOffer.id
                ),

              rejected_vendor_id:
                Number(vendorId),

              searching:
                true
            };

            emitToBooking({
              io,

              bookingId:
                booking.id,

              event:
                BOOKING_SOCKET_EVENTS
                  .SEARCHING,

              data:
                searchingPayload
            });

            emitBookingEventToUser({
              io,

              userId,

              event:
                BOOKING_SOCKET_EVENTS
                  .SEARCHING,

              data:
                searchingPayload
            });

            emitBookingEventToAdmins({
              io,

              event:
                BOOKING_SOCKET_EVENTS
                  .SEARCHING,

              data:
                searchingPayload
            });
          }

          return true;
        },
        {
          bookingId:
            booking.id,

          counterOfferId:
            counterOffer.id,

          vendorId,
          userId
        }
      );
    }

    return payload;
  };

/*
|--------------------------------------------------------------------------
| Reject Counter Offer by User
|--------------------------------------------------------------------------
| Transaction flow:
|
| 1. Counter offer row lock
| 2. User ownership validation
| 3. Booking row lock
| 4. Booking ownership and status validation
| 5. Vendor request row lock
| 6. Counter offer rejected
| 7. Vendor request user_rejected
| 8. Remaining active counter offers count
| 9. Booking searching_vendor restore when no active counter offer remains
| 10. Status history
| 11. Commit
| 12. Queue and Socket.IO events
|--------------------------------------------------------------------------
*/

const rejectCounterOfferByUser =
  async ({
    counterOfferId,
    userId,
    remarks = null
  }) => {
    const normalizedCounterOfferId =
      normalizePositiveInteger(
        counterOfferId,
        "Counter offer ID"
      );

    const normalizedUserId =
      normalizePositiveInteger(
        userId,
        "User ID"
      );

    const normalizedRemarks =
      normalizeOptionalString(
        remarks,
        1000
      );

    const transactionResult =
      await database.transaction(
        async (connection) => {
          /*
          |--------------------------------------------------------------------------
          | Lock Counter Offer
          |--------------------------------------------------------------------------
          */

          const counterOffer =
            await counterOfferRepository
              .findByIdForUpdate(
                normalizedCounterOfferId,
                connection
              );

          if (!counterOffer) {
            throw new AppError(
              "Counter offer not found",
              404,
              "COUNTER_OFFER_NOT_FOUND",
              {
                counter_offer_id:
                  normalizedCounterOfferId
              }
            );
          }

          /*
          |--------------------------------------------------------------------------
          | Validate Counter Offer Ownership
          |--------------------------------------------------------------------------
          */

          if (
            Number(
              counterOffer.user_id
            ) !== normalizedUserId
          ) {
            throw new AppError(
              "You are not authorized to reject this counter offer",
              403,
              "COUNTER_OFFER_ACCESS_DENIED",
              {
                counter_offer_id:
                  normalizedCounterOfferId,

                user_id:
                  normalizedUserId
              }
            );
          }

          /*
          |--------------------------------------------------------------------------
          | Validate Counter Offer Status
          |--------------------------------------------------------------------------
          */

          if (
            normalizeStatus(
              counterOffer.status
            ) !== "pending"
          ) {
            throw new AppError(
              "Counter offer has already been processed",
              409,
              "COUNTER_OFFER_ALREADY_PROCESSED",
              {
                counter_offer_id:
                  normalizedCounterOfferId,

                status:
                  counterOffer.status
              }
            );
          }

          const bookingId =
            normalizePositiveInteger(
              counterOffer.booking_id,
              "Booking ID"
            );

          const vendorId =
            normalizePositiveInteger(
              counterOffer.vendor_id,
              "Vendor ID"
            );

          /*
          |--------------------------------------------------------------------------
          | Lock Booking
          |--------------------------------------------------------------------------
          */

          const booking =
            requireBooking(
              await bookingRepository
                .findByIdForUpdate(
                  bookingId,
                  connection
                )
            );

          /*
          |--------------------------------------------------------------------------
          | Validate Booking Ownership
          |--------------------------------------------------------------------------
          */

          if (
            Number(booking.user_id) !==
            normalizedUserId
          ) {
            throw new AppError(
              "You are not authorized to modify this booking",
              403,
              "BOOKING_ACCESS_DENIED",
              {
                booking_id:
                  bookingId,

                user_id:
                  normalizedUserId
              }
            );
          }

          ensureBookingNotTerminal(
            booking
          );

          ensureBookingStatusAllowed(
            booking,
            COUNTER_OFFER_ACCEPTABLE_STATUSES,
            "updated after counter offer rejection"
          );

          ensureBookingNotExpired(
            booking
          );

          ensureBookingHasNoVendor(
            booking
          );

          /*
          |--------------------------------------------------------------------------
          | Lock Vendor Request
          |--------------------------------------------------------------------------
          */

          const vendorRequest =
            requireVendorRequest(
              await bookingVendorRequestRepository
                .findByBookingAndVendorForUpdate(
                  {
                    bookingId,
                    vendorId
                  },
                  connection
                ),
              {
                bookingId,
                vendorId
              }
            );

          ensureVendorRequestActionable(
            vendorRequest,
            [
              "counter_offered"
            ]
          );

          /*
          |--------------------------------------------------------------------------
          | Validate Counter Offer Amount Consistency
          |--------------------------------------------------------------------------
          */

          const counterOfferAmount =
            normalizeFare(
              counterOffer.amount,
              "Counter offer amount"
            );

          const vendorRequestAmount =
            normalizeFare(
              vendorRequest
                .vendor_counter_fare,
              "Vendor request counter fare"
            );

          if (
            counterOfferAmount !==
            vendorRequestAmount
          ) {
            throw new AppError(
              "Counter offer amount does not match the vendor request",
              409,
              "COUNTER_OFFER_AMOUNT_MISMATCH",
              {
                counter_offer_id:
                  normalizedCounterOfferId,

                counter_offer_amount:
                  counterOfferAmount,

                vendor_request_amount:
                  vendorRequestAmount
              }
            );
          }

          /*
          |--------------------------------------------------------------------------
          | Reject Counter Offer Record
          |--------------------------------------------------------------------------
          */

          const counterOfferRejectResult =
            await counterOfferRepository
              .markRejected(
                normalizedCounterOfferId,
                connection
              );

          if (
            !counterOfferRejectResult ||
            counterOfferRejectResult
              .affectedRows !== 1
          ) {
            throw new AppError(
              "Counter offer could not be rejected",
              409,
              "COUNTER_OFFER_REJECTION_FAILED",
              {
                counter_offer_id:
                  normalizedCounterOfferId
              }
            );
          }

          /*
          |--------------------------------------------------------------------------
          | Mark Vendor Request User Rejected
          |--------------------------------------------------------------------------
          */

          const vendorRequestRejectResult =
            await bookingVendorRequestRepository
              .markUserRejected(
                {
                  bookingId,
                  vendorId
                },
                connection
              );

          if (
            !vendorRequestRejectResult ||
            vendorRequestRejectResult
              .affectedRows !== 1
          ) {
            throw new AppError(
              "Vendor booking request could not be marked as rejected",
              500,
              "VENDOR_COUNTER_OFFER_REJECTION_FAILED",
              {
                booking_id:
                  bookingId,

                vendor_id:
                  vendorId
              }
            );
          }

          /*
          |--------------------------------------------------------------------------
          | Count Remaining Active Counter Offers
          |--------------------------------------------------------------------------
          */

          const remainingCounterOffers =
            await counterOfferRepository
              .countPendingByBookingId(
                bookingId,
                connection
              );

          const remainingPendingVendors =
            await bookingVendorRequestRepository
              .countPendingForBooking(
                bookingId,
                connection
              );

          /*
          |--------------------------------------------------------------------------
          | Restore Booking to Searching Vendor
          |--------------------------------------------------------------------------
          | Booking counter_offer_pending status mein sirf tab rahegi jab koi
          | doosra valid pending counter offer abhi available ho.
          |--------------------------------------------------------------------------
          */

          let finalBookingStatus =
            booking.status;

          let bookingStatusChanged =
            false;

          if (
            booking.status ===
              "counter_offer_pending" &&
            remainingCounterOffers === 0
          ) {
            const restoreResult =
              await bookingRepository
                .restoreSearchingVendorStatus(
                  bookingId,
                  connection
                );

            if (
              !restoreResult ||
              restoreResult.affectedRows !==
                1
            ) {
              throw new AppError(
                "Booking could not be restored to vendor search",
                409,
                "BOOKING_SEARCH_RESTORE_FAILED",
                {
                  booking_id:
                    bookingId
                }
              );
            }

            finalBookingStatus =
              "searching_vendor";

            bookingStatusChanged =
              true;
          }

          /*
          |--------------------------------------------------------------------------
          | Booking Status History
          |--------------------------------------------------------------------------
          */

          await bookingStatusHistoryRepository
            .create(
              {
                bookingId,

                oldStatus:
                  booking.status,

                newStatus:
                  finalBookingStatus,

                changedByType:
                  "user",

                changedById:
                  normalizedUserId,

                remarks:
                  normalizedRemarks ||
                  `User rejected vendor counter offer of ${counterOfferAmount}`
              },
              connection
            );

          /*
          |--------------------------------------------------------------------------
          | Fetch Updated Records
          |--------------------------------------------------------------------------
          */

          const updatedBooking =
            await bookingRepository
              .findById(
                bookingId,
                connection
              );

          if (!updatedBooking) {
            throw new AppError(
              "Booking could not be fetched after counter offer rejection",
              500,
              "BOOKING_FETCH_AFTER_COUNTER_OFFER_REJECTION_FAILED"
            );
          }

          const updatedCounterOffer =
            await counterOfferRepository
              .findById(
                normalizedCounterOfferId,
                connection
              );

          if (!updatedCounterOffer) {
            throw new AppError(
              "Rejected counter offer could not be fetched",
              500,
              "REJECTED_COUNTER_OFFER_FETCH_FAILED"
            );
          }

          return {
            previousBooking:
              booking,

            booking:
              updatedBooking,

            counterOffer:
              updatedCounterOffer,

            vendorId,

            counterOfferAmount,

            remainingCounterOffers,

            remainingPendingVendors,

            finalBookingStatus,

            bookingStatusChanged
          };
        }
      );

    /*
    |--------------------------------------------------------------------------
    | Post-Commit Processing
    |--------------------------------------------------------------------------
    */

    const realtimePayload =
      await processRejectedCounterOfferPostCommit(
        {
          previousBooking:
            transactionResult
              .previousBooking,

          booking:
            transactionResult
              .booking,

          counterOffer:
            transactionResult
              .counterOffer,

          userId:
            normalizedUserId,

          vendorId:
            transactionResult
              .vendorId,

          finalBookingStatus:
            transactionResult
              .finalBookingStatus,

          remarks:
            normalizedRemarks
        }
      );

    logger.info(
      {
        bookingId:
          transactionResult
            .booking
            .id,

        bookingNumber:
          transactionResult
            .booking
            .booking_number,

        counterOfferId:
          normalizedCounterOfferId,

        userId:
          normalizedUserId,

        vendorId:
          transactionResult
            .vendorId,

        counterOfferAmount:
          transactionResult
            .counterOfferAmount,

        finalBookingStatus:
          transactionResult
            .finalBookingStatus,

        remainingCounterOffers:
          transactionResult
            .remainingCounterOffers,

        remainingPendingVendors:
          transactionResult
            .remainingPendingVendors
      },
      "User rejected vendor counter offer successfully"
    );

    return {
      booking: {
        id:
          Number(
            transactionResult
              .booking
              .id
          ),

        booking_number:
          transactionResult
            .booking
            .booking_number,

        user_id:
          Number(
            transactionResult
              .booking
              .user_id
          ),

        status:
          transactionResult
            .booking
            .status,

        user_offered_fare:
          Number(
            transactionResult
              .booking
              .user_offered_fare
          ),

        expires_at:
          transactionResult
            .booking
            .expires_at
      },

      counter_offer: {
        id:
          Number(
            transactionResult
              .counterOffer
              .id
          ),

        vendor_id:
          Number(
            transactionResult
              .counterOffer
              .vendor_id
          ),

        amount:
          Number(
            transactionResult
              .counterOffer
              .amount
          ),

        status:
          transactionResult
            .counterOffer
            .status,

        responded_at:
          transactionResult
            .counterOffer
            .responded_at
      },

      matching: {
        remaining_counter_offers:
          transactionResult
            .remainingCounterOffers,

        remaining_pending_vendors:
          transactionResult
            .remainingPendingVendors,

        searching:
          transactionResult
            .finalBookingStatus ===
          "searching_vendor"
      },

      realtime:
        realtimePayload
    };
  };

module.exports = {
  /*
  |--------------------------------------------------------------------------
  | Public Service Methods
  |--------------------------------------------------------------------------
  */

  acceptBooking,
  rejectBooking,

  createCounterOffer,
  acceptCounterOfferByUser,
  rejectCounterOfferByUser,

  /*
  |--------------------------------------------------------------------------
  | Validation and Normalization Helpers
  |--------------------------------------------------------------------------
  */

  normalizePositiveInteger,
  normalizeFare,
  normalizeOptionalFare,

  isBookingExpired,

  requireBooking,
  ensureBookingNotTerminal,
  ensureBookingNotExpired,
  ensureBookingHasNoVendor,
  ensureBookingStatusAllowed,

  requireVendorRequest,
  ensureVendorRequestActionable,

  validateVendorEligibility,

  /*
  |--------------------------------------------------------------------------
  | Transaction Context Helper
  |--------------------------------------------------------------------------
  */

  getLockedVendorBookingContext,

  /*
  |--------------------------------------------------------------------------
  | Post-Commit Processing Helpers
  |--------------------------------------------------------------------------
  */

  processVendorAcceptedPostCommit,
  processVendorRejectedPostCommit,

  processCounterOfferPostCommit,
  processAcceptedCounterOfferPostCommit,
  processRejectedCounterOfferPostCommit
};