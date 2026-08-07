const database = require(
  "../../../config/database"
);

const bookingRepository = require(
  "../repositories/booking.repository"
);

const bookingStatusHistoryRepository =
  require(
    "../repositories/bookingStatusHistory.repository"
  );

/*
|--------------------------------------------------------------------------
| Booking Status Constants
|--------------------------------------------------------------------------
*/

const STATUS_TRANSITIONS =
  Object.freeze({
    driver_on_the_way: {
      currentStatuses: [
        "confirmed"
      ],
      timestampColumn:
        "driver_on_the_way_at",
      allowedActorTypes: [
        "driver",
        "vendor",
        "admin",
        "system"
      ]
    },

    driver_arrived: {
      currentStatuses: [
        "driver_on_the_way"
      ],
      timestampColumn:
        "driver_arrived_at",
      allowedActorTypes: [
        "driver",
        "vendor",
        "admin",
        "system"
      ]
    },

    ride_started: {
      currentStatuses: [
        "driver_arrived"
      ],
      timestampColumn:
        "started_at",
      allowedActorTypes: [
        "driver",
        "vendor",
        "admin",
        "system"
      ]
    },

    ride_completed: {
      currentStatuses: [
        "ride_started"
      ],
      timestampColumn:
        "completed_at",
      allowedActorTypes: [
        "driver",
        "vendor",
        "admin",
        "system"
      ]
    }
  });

const ACTOR_TYPES =
  new Set([
    "admin",
    "vendor",
    "driver",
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
  code = "BOOKING_STATUS_ERROR",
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
| Normalizers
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

const normalizeActorType = (
  actorType
) => {
  const normalizedValue =
    String(
      actorType || ""
    )
      .trim()
      .toLowerCase();

  if (
    !ACTOR_TYPES.has(
      normalizedValue
    )
  ) {
    throw createServiceError(
      "actorType must be admin, vendor, driver, or system",
      422,
      "INVALID_ACTOR_TYPE"
    );
  }

  return normalizedValue;
};

const normalizeRemarks = (
  remarks
) => {
  if (
    remarks === undefined ||
    remarks === null
  ) {
    return null;
  }

  const normalizedValue =
    String(
      remarks
    )
      .trim();

  if (
    normalizedValue.length === 0
  ) {
    return null;
  }

  if (
    normalizedValue.length > 1000
  ) {
    throw createServiceError(
      "remarks must not exceed 1000 characters",
      422,
      "INVALID_REMARKS"
    );
  }

  return normalizedValue;
};

/*
|--------------------------------------------------------------------------
| Authorization
|--------------------------------------------------------------------------
*/

const assertActorCanUpdateBooking =
  ({
    booking,
    actorType,
    actorId,
    newStatus
  }) => {
    const transition =
      STATUS_TRANSITIONS[
        newStatus
      ];

    if (
      !transition
        .allowedActorTypes
        .includes(
          actorType
        )
    ) {
      throw createServiceError(
        "You are not allowed to update this booking status",
        403,
        "BOOKING_STATUS_FORBIDDEN"
      );
    }

    if (
      actorType ===
      "system"
    ) {
      return;
    }

    if (
      actorType ===
      "admin"
    ) {
      if (!actorId) {
        throw createServiceError(
          "actorId is required for admin status updates",
          422,
          "ACTOR_ID_REQUIRED"
        );
      }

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
      "vendor" &&
      Number(
        booking.vendor_id
      ) !== actorId
    ) {
      throw createServiceError(
        "This booking does not belong to the authenticated vendor",
        403,
        "VENDOR_BOOKING_MISMATCH"
      );
    }

    if (
      actorType ===
      "driver" &&
      Number(
        booking.driver_id
      ) !== actorId
    ) {
      throw createServiceError(
        "This booking is not assigned to the authenticated driver",
        403,
        "DRIVER_BOOKING_MISMATCH"
      );
    }
  };

/*
|--------------------------------------------------------------------------
| Assignment Validation
|--------------------------------------------------------------------------
*/

const assertBookingHasActiveAssignment =
  (
    booking
  ) => {
    if (
      !booking.vendor_id ||
      !booking.driver_id ||
      !booking.vehicle_id
    ) {
      throw createServiceError(
        "Booking does not have a complete active assignment",
        409,
        "BOOKING_ASSIGNMENT_INCOMPLETE"
      );
    }
  };

/*
|--------------------------------------------------------------------------
| Release Booking Resources
|--------------------------------------------------------------------------
*/

const releaseCompletedBookingResources =
  async (
    {
      booking,
      connection
    }
  ) => {
    const [
      assignmentResult
    ] =
      await connection.execute(
        `
          UPDATE booking_assignments
          SET
            status = 'completed',
            updated_at = NOW()
          WHERE booking_id = ?
            AND status = 'active'
        `,
        [
          booking.id
        ]
      );

    if (
      assignmentResult
        .affectedRows > 1
    ) {
      throw createServiceError(
        "Multiple active booking assignments were found",
        409,
        "MULTIPLE_ACTIVE_ASSIGNMENTS"
      );
    }

    const [
      driverResult
    ] =
      await connection.execute(
        `
          UPDATE drivers
          SET
            availability_status =
              'available',
            updated_at = NOW()
          WHERE id = ?
            AND availability_status =
              'busy'
            AND status = 'approved'
        `,
        [
          booking.driver_id
        ]
      );

    if (
      driverResult
        .affectedRows !== 1
    ) {
      throw createServiceError(
        "Driver availability could not be released",
        409,
        "DRIVER_RELEASE_FAILED"
      );
    }

    const [
      vehicleResult
    ] =
      await connection.execute(
        `
          UPDATE vehicles
          SET
            availability_status =
              'available',
            updated_at = NOW()
          WHERE id = ?
            AND availability_status =
              'busy'
            AND status = 'approved'
        `,
        [
          booking.vehicle_id
        ]
      );

    if (
      vehicleResult
        .affectedRows !== 1
    ) {
      throw createServiceError(
        "Vehicle availability could not be released",
        409,
        "VEHICLE_RELEASE_FAILED"
      );
    }

    return {
      assignmentCompleted:
        assignmentResult
          .affectedRows === 1,

      driverReleased:
        true,

      vehicleReleased:
        true
    };
  };

/*
|--------------------------------------------------------------------------
| Change Booking Status
|--------------------------------------------------------------------------
*/

const changeStatus = async (
  {
    bookingId,
    newStatus,
    actorType,
    actorId = null,
    remarks = null
  }
) => {
  const normalizedBookingId =
    normalizeId(
      bookingId,
      "bookingId"
    );

  const normalizedNewStatus =
    String(
      newStatus || ""
    )
      .trim()
      .toLowerCase();

  const transition =
    STATUS_TRANSITIONS[
      normalizedNewStatus
    ];

  if (!transition) {
    throw createServiceError(
      "Unsupported booking status transition",
      422,
      "INVALID_BOOKING_STATUS",
      {
        newStatus:
          normalizedNewStatus
      }
    );
  }

  const normalizedActorType =
    normalizeActorType(
      actorType
    );

  const normalizedActorId =
    normalizeOptionalId(
      actorId,
      "actorId"
    );

  const normalizedRemarks =
    normalizeRemarks(
      remarks
    );

  const pool =
    database.getPool();

  const connection =
    await pool.getConnection();

  let previousStatus =
    null;

  let resourceRelease =
    null;

  try {
    await connection
      .beginTransaction();

    const booking =
      await bookingRepository
        .findByIdForUpdate(
          normalizedBookingId,
          connection
        );

    if (!booking) {
      throw createServiceError(
        "Booking not found",
        404,
        "BOOKING_NOT_FOUND"
      );
    }

    previousStatus =
      booking.status;

    if (
      previousStatus ===
      normalizedNewStatus
    ) {
      await connection
        .commit();

      return {
        booking:
          await bookingRepository
            .getDetailsById(
              normalizedBookingId
            ),

        transition: {
          oldStatus:
            previousStatus,
          newStatus:
            normalizedNewStatus,
          alreadyUpdated:
            true
        },

        resourceRelease:
          null
      };
    }

    if (
      !transition
        .currentStatuses
        .includes(
          previousStatus
        )
    ) {
      throw createServiceError(
        `Booking status cannot change from ${previousStatus} to ${normalizedNewStatus}`,
        409,
        "INVALID_STATUS_TRANSITION",
        {
          currentStatus:
            previousStatus,
          requestedStatus:
            normalizedNewStatus,
          allowedCurrentStatuses:
            transition
              .currentStatuses
        }
      );
    }

    assertBookingHasActiveAssignment(
      booking
    );

    assertActorCanUpdateBooking({
      booking,
      actorType:
        normalizedActorType,
      actorId:
        normalizedActorId,
      newStatus:
        normalizedNewStatus
    });

    const updateResult =
      await bookingRepository
        .updateStatus(
          {
            bookingId:
              normalizedBookingId,

            currentStatuses:
              transition
                .currentStatuses,

            newStatus:
              normalizedNewStatus,

            timestampColumn:
              transition
                .timestampColumn,

            cancellationReason:
              null
          },
          connection
        );

    if (
      !updateResult ||
      updateResult
        .affectedRows !== 1
    ) {
      throw createServiceError(
        "Booking status could not be updated",
        409,
        "BOOKING_STATUS_UPDATE_FAILED"
      );
    }

    const history =
      await bookingStatusHistoryRepository
        .create(
          {
            bookingId:
              normalizedBookingId,

            oldStatus:
              previousStatus,

            newStatus:
              normalizedNewStatus,

            changedByType:
              normalizedActorType,

            changedById:
              normalizedActorId,

            remarks:
              normalizedRemarks
          },
          connection
        );

    if (
      !history ||
      !history.id
    ) {
      throw createServiceError(
        "Booking status history could not be created",
        500,
        "BOOKING_STATUS_HISTORY_FAILED"
      );
    }

    if (
      normalizedNewStatus ===
      "ride_completed"
    ) {
      resourceRelease =
        await releaseCompletedBookingResources({
          booking,
          connection
        });
    }

    await connection
      .commit();

    const updatedBooking =
      await bookingRepository
        .getDetailsById(
          normalizedBookingId
        );

    return {
      booking:
        updatedBooking || {
          ...booking,
          status:
            normalizedNewStatus
        },

      transition: {
        oldStatus:
          previousStatus,
        newStatus:
          normalizedNewStatus,
        alreadyUpdated:
          false,

        changedBy: {
          type:
            normalizedActorType,
          id:
            normalizedActorId
        },

        remarks:
          normalizedRemarks,

        historyId:
          history.id
      },

      resourceRelease
    };
  } catch (
    error
  ) {
    try {
      await connection
        .rollback();
    } catch (
      rollbackError
    ) {
      error.rollbackError =
        rollbackError;
    }

    throw error;
  } finally {
    connection.release();
  }
};

/*
|--------------------------------------------------------------------------
| Driver On the Way
|--------------------------------------------------------------------------
*/

const markDriverOnTheWay =
  async (
    payload
  ) => {
    return changeStatus({
      ...payload,
      newStatus:
        "driver_on_the_way"
    });
  };

/*
|--------------------------------------------------------------------------
| Driver Arrived
|--------------------------------------------------------------------------
*/

const markDriverArrived =
  async (
    payload
  ) => {
    return changeStatus({
      ...payload,
      newStatus:
        "driver_arrived"
    });
  };

/*
|--------------------------------------------------------------------------
| Ride Started
|--------------------------------------------------------------------------
|
| IMPORTANT
|
| Ride must NOT be started directly from any controller or route.
|
| This method is reserved ONLY for bookingRideOtp.service.js after
| successful booking-specific OTP verification.
|
*/

const markRideStarted =
  async (
    payload
  ) => {
    return changeStatus({
      ...payload,
      newStatus:
        "ride_started"
    });
  };
/*
|--------------------------------------------------------------------------
| Ride Completed
|--------------------------------------------------------------------------
*/

const markRideCompleted =
  async (
    payload
  ) => {
    return changeStatus({
      ...payload,
      newStatus:
        "ride_completed"
    });
  };

/*
|--------------------------------------------------------------------------
| Get Booking Status Timeline
|--------------------------------------------------------------------------
*/

const getBookingStatusTimeline =
  async (
    bookingId
  ) => {
    const normalizedBookingId =
      normalizeId(
        bookingId,
        "bookingId"
      );

    const booking =
      await bookingRepository
        .findById(
          normalizedBookingId
        );

    if (!booking) {
      throw createServiceError(
        "Booking not found",
        404,
        "BOOKING_NOT_FOUND"
      );
    }

    const history =
      await bookingStatusHistoryRepository
        .findByBookingId(
          normalizedBookingId
        );

    return {
      booking: {
        id:
          normalizedBookingId,
        bookingNumber:
          booking
            .booking_number,
        currentStatus:
          booking.status
      },

      history
    };
  };

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  changeStatus,
  markDriverOnTheWay,
  markDriverArrived,
  markRideStarted,
  markRideCompleted,
  getBookingStatusTimeline
};
