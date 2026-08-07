const database = require(
  "../../../config/database"
);

const AppError = require(
  "../../../utils/AppError"
);

const bookingRepository = require(
  "../repositories/booking.repository"
);

const bookingAssignmentRepository = require(
  "../repositories/bookingAssignment.repository"
);

const bookingStatusHistoryRepository = require(
  "../repositories/bookingStatusHistory.repository"
);

/*
|--------------------------------------------------------------------------
| Cancellation Configuration
|--------------------------------------------------------------------------
*/

const CANCELLATION_STATUS_BY_ACTOR =
  Object.freeze({
    user:
      "cancelled_by_user",

    vendor:
      "cancelled_by_vendor",

    admin:
      "cancelled_by_admin",

    driver:
      "cancelled_by_vendor"
  });

const CANCELLABLE_BOOKING_STATUSES =
  Object.freeze([
    "searching_vendor",
    "counter_offer_pending",
    "vendor_accepted",
    "waiting_for_driver",
    "confirmed",
    "driver_on_the_way",
    "driver_arrived"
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
| Normalize Helpers
|--------------------------------------------------------------------------
*/

const normalizePositiveInteger = (
  value,
  fieldName
) => {
  const normalizedValue =
    Number(value);

  if (
    !Number.isSafeInteger(
      normalizedValue
    ) ||
    normalizedValue <= 0
  ) {
    throw new AppError(
      `${fieldName} must be a valid positive integer`,
      422,
      "VALIDATION_ERROR"
    );
  }

  return normalizedValue;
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
    !Object.prototype.hasOwnProperty.call(
      CANCELLATION_STATUS_BY_ACTOR,
      normalizedValue
    )
  ) {
    throw new AppError(
      "Unsupported cancellation actor type",
      403,
      "UNSUPPORTED_CANCELLATION_ACTOR"
    );
  }

  return normalizedValue;
};

const normalizeReason = (
  reason
) => {
  const normalizedValue =
    String(
      reason || ""
    )
      .trim();

  if (!normalizedValue) {
    throw new AppError(
      "Cancellation reason is required",
      422,
      "CANCELLATION_REASON_REQUIRED"
    );
  }

  if (
    normalizedValue.length >
    1000
  ) {
    throw new AppError(
      "Cancellation reason must not exceed 1000 characters",
      422,
      "CANCELLATION_REASON_TOO_LONG"
    );
  }

  return normalizedValue;
};

/*
|--------------------------------------------------------------------------
| Validate Actor Scope
|--------------------------------------------------------------------------
*/

const validateActorScope = ({
  booking,
  assignment,
  actorType,
  actorId,
  actorVendorId
}) => {
  if (
    actorType ===
    "admin"
  ) {
    return;
  }

  if (
    actorType ===
    "user"
  ) {
    if (
      String(
        booking.user_id
      ) !==
      String(
        actorId
      )
    ) {
      throw new AppError(
        "You cannot cancel another user's booking",
        403,
        "BOOKING_SCOPE_VIOLATION"
      );
    }

    return;
  }

  if (
    !assignment
  ) {
    throw new AppError(
      "Active booking assignment was not found",
      409,
      "ACTIVE_ASSIGNMENT_NOT_FOUND"
    );
  }

  if (
    actorType ===
    "vendor"
  ) {
    if (
      String(
        assignment.vendor_id
      ) !==
      String(
        actorId
      )
    ) {
      throw new AppError(
        "You cannot cancel another vendor's booking",
        403,
        "BOOKING_SCOPE_VIOLATION"
      );
    }

    return;
  }

  if (
    actorType ===
    "driver"
  ) {
    if (
      String(
        assignment.driver_id
      ) !==
      String(
        actorId
      )
    ) {
      throw new AppError(
        "You cannot cancel another driver's booking",
        403,
        "BOOKING_SCOPE_VIOLATION"
      );
    }

    if (
      actorVendorId &&
      String(
        assignment.vendor_id
      ) !==
      String(
        actorVendorId
      )
    ) {
      throw new AppError(
        "Driver vendor scope does not match the booking assignment",
        403,
        "VENDOR_SCOPE_VIOLATION"
      );
    }
  }
};

/*
|--------------------------------------------------------------------------
| Release Assigned Driver and Vehicle
|--------------------------------------------------------------------------
*/

const releaseAssignedResources =
  async (
    assignment,
    connection
  ) => {
    if (!assignment) {
      return;
    }

    if (
      assignment.driver_id
    ) {
      await connection.execute(
        `
          UPDATE drivers
          SET
            availability_status = 'available'
          WHERE id = ?
            AND availability_status = 'busy'
        `,
        [
          assignment.driver_id
        ]
      );
    }

    if (
      assignment.vehicle_id
    ) {
      await connection.execute(
        `
          UPDATE vehicles
          SET
            availability_status = 'available',
            updated_at = NOW()
          WHERE id = ?
            AND availability_status = 'busy'
        `,
        [
          assignment.vehicle_id
        ]
      );
    }
  };

/*
|--------------------------------------------------------------------------
| Cancel Booking
|--------------------------------------------------------------------------
*/

const cancelBooking = async ({
  bookingId,
  actorType,
  actorId = null,
  actorVendorId = null,
  reason
}) => {
  const normalizedBookingId =
    normalizePositiveInteger(
      bookingId,
      "Booking ID"
    );

  const normalizedActorType =
    normalizeActorType(
      actorType
    );

  const normalizedActorId =
    actorId === null ||
    actorId === undefined
      ? null
      : normalizePositiveInteger(
          actorId,
          "Actor ID"
        );

  const normalizedReason =
    normalizeReason(
      reason
    );

  const cancelledStatus =
    CANCELLATION_STATUS_BY_ACTOR[
      normalizedActorType
    ];

  const pool =
    database.getPool();

  const connection =
    await pool.getConnection();

  try {
    await connection.beginTransaction();

    const booking =
      await bookingRepository
        .findByIdForUpdate(
          normalizedBookingId,
          connection
        );

    if (!booking) {
      throw new AppError(
        "Booking was not found",
        404,
        "BOOKING_NOT_FOUND"
      );
    }

    if (
      TERMINAL_BOOKING_STATUSES
        .includes(
          booking.status
        )
    ) {
      if (
        booking.status ===
        cancelledStatus
      ) {
        await connection.rollback();

        return {
          booking,
          assignment:
            await bookingAssignmentRepository
              .findActiveByBookingId(
                normalizedBookingId
              ),

          cancellation: {
            oldStatus:
              booking.status,

            newStatus:
              booking.status,

            alreadyCancelled:
              true,

            cancelledByType:
              normalizedActorType,

            cancelledById:
              normalizedActorId,

            reason:
              booking.cancellation_reason ||
              normalizedReason
          }
        };
      }

      throw new AppError(
        `Booking cannot be cancelled from status '${booking.status}'`,
        409,
        "BOOKING_NOT_CANCELLABLE"
      );
    }

    if (
      !CANCELLABLE_BOOKING_STATUSES
        .includes(
          booking.status
        )
    ) {
      throw new AppError(
        `Booking cannot be cancelled from status '${booking.status}'`,
        409,
        "BOOKING_NOT_CANCELLABLE"
      );
    }

    const assignment =
      await bookingAssignmentRepository
        .findActiveByBookingIdForUpdate(
          normalizedBookingId,
          connection
        );

    validateActorScope({
      booking,
      assignment,
      actorType:
        normalizedActorType,
      actorId:
        normalizedActorId,
      actorVendorId
    });

    const oldStatus =
      booking.status;

    const cancelResult =
      await bookingRepository
        .cancel(
          {
            bookingId:
              normalizedBookingId,

            cancelledStatus,

            cancellationReason:
              normalizedReason,

            allowedCurrentStatuses:
              CANCELLABLE_BOOKING_STATUSES
          },
          connection
        );

    if (
      !cancelResult ||
      cancelResult.affectedRows !==
        1
    ) {
      throw new AppError(
        "Booking cancellation could not be completed because its status changed",
        409,
        "BOOKING_STATUS_CONFLICT"
      );
    }

    if (assignment) {
      const assignmentResult =
        await bookingAssignmentRepository
          .deactivate(
            {
              assignmentId:
                assignment.id,

              status:
                "cancelled"
            },
            connection
          );

      if (
        !assignmentResult ||
        assignmentResult.affectedRows !==
          1
      ) {
        throw new AppError(
          "Active booking assignment could not be cancelled",
          409,
          "ASSIGNMENT_CANCELLATION_CONFLICT"
        );
      }

      await releaseAssignedResources(
        assignment,
        connection
      );
    }

    const statusHistory =
      await bookingStatusHistoryRepository
        .create(
          {
            bookingId:
              normalizedBookingId,

            oldStatus,

            newStatus:
              cancelledStatus,

            changedByType:
              normalizedActorType,

            changedById:
              normalizedActorId,

            remarks:
              normalizedReason
          },
          connection
        );

    await connection.commit();

    const updatedBooking =
      await bookingRepository
        .findById(
          normalizedBookingId
        );

    return {
      booking:
        updatedBooking,

      assignment:
        assignment
          ? {
              ...assignment,
              status:
                "cancelled"
            }
          : null,

      statusHistory,

      cancellation: {
        oldStatus,

        newStatus:
          cancelledStatus,

        alreadyCancelled:
          false,

        cancelledByType:
          normalizedActorType,

        cancelledById:
          normalizedActorId,

        reason:
          normalizedReason
      }
    };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (
      rollbackError
    ) {
      if (
        !error.rollbackError
      ) {
        error.rollbackError =
          rollbackError;
      }
    }

    throw error;
  } finally {
    connection.release();
  }
};

/*
|--------------------------------------------------------------------------
| Actor-Specific Cancellation Methods
|--------------------------------------------------------------------------
*/

const cancelByUser = ({
  bookingId,
  userId,
  reason
}) => {
  return cancelBooking({
    bookingId,
    actorType:
      "user",
    actorId:
      userId,
    reason
  });
};

const cancelByVendor = ({
  bookingId,
  vendorId,
  reason
}) => {
  return cancelBooking({
    bookingId,
    actorType:
      "vendor",
    actorId:
      vendorId,
    reason
  });
};

const cancelByAdmin = ({
  bookingId,
  adminId,
  reason
}) => {
  return cancelBooking({
    bookingId,
    actorType:
      "admin",
    actorId:
      adminId,
    reason
  });
};

const cancelByDriver = ({
  bookingId,
  driverId,
  vendorId = null,
  reason
}) => {
  return cancelBooking({
    bookingId,
    actorType:
      "driver",
    actorId:
      driverId,
    actorVendorId:
      vendorId,
    reason
  });
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  CANCELLATION_STATUS_BY_ACTOR,
  CANCELLABLE_BOOKING_STATUSES,
  TERMINAL_BOOKING_STATUSES,

  cancelBooking,
  cancelByUser,
  cancelByVendor,
  cancelByAdmin,
  cancelByDriver
};
