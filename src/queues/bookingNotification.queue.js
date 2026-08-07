const {
  createQueue,
  createQueueEvents
} = require("./connection");

const logger = require("../config/logger");

/*
|--------------------------------------------------------------------------
| Queue Constants
|--------------------------------------------------------------------------
*/

const BOOKING_NOTIFICATION_QUEUE_NAME =
  "booking-notification";

const BOOKING_NOTIFICATION_JOB_NAMES =
  Object.freeze({
    BROADCAST_NEW_BOOKING:
      "broadcast-new-booking",

    NOTIFY_VENDOR_ACCEPTED:
      "notify-vendor-accepted",

    NOTIFY_COUNTER_OFFER:
      "notify-counter-offer",

    NOTIFY_COUNTER_OFFER_ACCEPTED:
      "notify-counter-offer-accepted",

    NOTIFY_COUNTER_OFFER_REJECTED:
      "notify-counter-offer-rejected",

    NOTIFY_DRIVER_ASSIGNED:
      "notify-driver-assigned",

    NOTIFY_STATUS_UPDATED:
      "notify-status-updated",

    NOTIFY_BOOKING_CANCELLED:
      "notify-booking-cancelled",

    NOTIFY_BOOKING_EXPIRED:
      "notify-booking-expired"
  });

/*
|--------------------------------------------------------------------------
| Queue Instance
|--------------------------------------------------------------------------
*/

const bookingNotificationQueue =
  createQueue(
    BOOKING_NOTIFICATION_QUEUE_NAME,
    {
      defaultJobOptions: {
        attempts: 5,

        backoff: {
          type: "exponential",
          delay: 2000
        },

        removeOnComplete: {
          age: 3600,
          count: 2000
        },

        removeOnFail: {
          age: 86400,
          count: 5000
        }
      }
    }
  );

/*
|--------------------------------------------------------------------------
| Queue Events
|--------------------------------------------------------------------------
*/

const bookingNotificationQueueEvents =
  createQueueEvents(
    BOOKING_NOTIFICATION_QUEUE_NAME
  );

/*
|--------------------------------------------------------------------------
| Validation Helpers
|--------------------------------------------------------------------------
*/

const normalizePositiveId = (
  value,
  fieldName
) => {
  const id = Number(value);

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    throw new Error(
      `${fieldName} must be a valid positive integer`
    );
  }

  return id;
};

const normalizeOptionalPositiveId = (
  value,
  fieldName
) => {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  return normalizePositiveId(
    value,
    fieldName
  );
};

const normalizeVendorIds = (
  vendorIds
) => {
  if (!Array.isArray(vendorIds)) {
    throw new Error(
      "Vendor IDs must be an array"
    );
  }

  return [
    ...new Set(
      vendorIds.map((vendorId) =>
        normalizePositiveId(
          vendorId,
          "Vendor ID"
        )
      )
    )
  ];
};

const requireObject = (
  value,
  fieldName
) => {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    throw new Error(
      `${fieldName} must be a valid object`
    );
  }

  return value;
};

/*
|--------------------------------------------------------------------------
| Build Deterministic Job ID
|--------------------------------------------------------------------------
*/

const buildJobId = ({
  jobName,
  bookingId,
  recipientType = null,
  recipientId = null,
  uniqueSuffix = null
}) => {
  const parts = [
    jobName,
    `booking-${bookingId}`
  ];

  if (recipientType) {
    parts.push(recipientType);
  }

  if (recipientId) {
    parts.push(String(recipientId));
  }

  if (uniqueSuffix) {
    parts.push(String(uniqueSuffix));
  }

  return parts.join("-");
};

/*
|--------------------------------------------------------------------------
| Add Booking Notification Job
|--------------------------------------------------------------------------
*/

const addBookingNotificationJob =
  async ({
    jobName,
    data,
    jobId = null,
    delay = 0,
    attempts = null
  }) => {
    if (
      !Object.values(
        BOOKING_NOTIFICATION_JOB_NAMES
      ).includes(jobName)
    ) {
      throw new Error(
        "Invalid booking notification job name"
      );
    }

    const payload =
      requireObject(
        data,
        "Booking notification data"
      );

    const options = {
      delay: Math.max(
        Number(delay) || 0,
        0
      )
    };

    if (jobId) {
      options.jobId = jobId;
    }

    if (
      Number.isInteger(
        Number(attempts)
      ) &&
      Number(attempts) > 0
    ) {
      options.attempts =
        Number(attempts);
    }

    const job =
      await bookingNotificationQueue.add(
        jobName,
        {
          ...payload,
          queued_at:
            new Date().toISOString()
        },
        options
      );

    logger.info(
      {
        queue:
          BOOKING_NOTIFICATION_QUEUE_NAME,
        jobId: job.id,
        jobName,
        bookingId:
          payload.booking_id || null,
        delayMs:
          options.delay
      },
      "Booking notification job added successfully"
    );

    return job;
  };

/*
|--------------------------------------------------------------------------
| Broadcast New Booking
|--------------------------------------------------------------------------
| Booking eligible vendors ko Socket.IO, database notification aur push
| notification ke through bhejne ke liye worker is job ko process karega.
|--------------------------------------------------------------------------
*/

const queueNewBookingBroadcast =
  async ({
    booking,
    vendorIds
  }) => {
    const normalizedBooking =
      requireObject(
        booking,
        "Booking"
      );

    const bookingId =
      normalizePositiveId(
        normalizedBooking.id ||
          normalizedBooking.booking_id,
        "Booking ID"
      );

    const normalizedVendorIds =
      normalizeVendorIds(
        vendorIds
      );

    if (
      normalizedVendorIds.length === 0
    ) {
      return null;
    }

    return addBookingNotificationJob({
      jobName:
        BOOKING_NOTIFICATION_JOB_NAMES
          .BROADCAST_NEW_BOOKING,

      jobId: buildJobId({
        jobName:
          BOOKING_NOTIFICATION_JOB_NAMES
            .BROADCAST_NEW_BOOKING,
        bookingId,
        uniqueSuffix:
          Date.now()
      }),

      data: {
        booking_id:
          bookingId,

        booking:
          normalizedBooking,

        vendor_ids:
          normalizedVendorIds
      }
    });
  };

/*
|--------------------------------------------------------------------------
| Notify User That Vendor Accepted
|--------------------------------------------------------------------------
*/

const queueVendorAcceptedNotification =
  async ({
    bookingId,
    userId,
    vendorId,
    finalFare,
    booking = null
  }) => {
    const normalizedBookingId =
      normalizePositiveId(
        bookingId,
        "Booking ID"
      );

    const normalizedUserId =
      normalizePositiveId(
        userId,
        "User ID"
      );

    const normalizedVendorId =
      normalizePositiveId(
        vendorId,
        "Vendor ID"
      );

    return addBookingNotificationJob({
      jobName:
        BOOKING_NOTIFICATION_JOB_NAMES
          .NOTIFY_VENDOR_ACCEPTED,

      jobId: buildJobId({
        jobName:
          BOOKING_NOTIFICATION_JOB_NAMES
            .NOTIFY_VENDOR_ACCEPTED,
        bookingId:
          normalizedBookingId,
        recipientType:
          "user",
        recipientId:
          normalizedUserId
      }),

      data: {
        booking_id:
          normalizedBookingId,

        user_id:
          normalizedUserId,

        vendor_id:
          normalizedVendorId,

        final_fare:
          finalFare === null ||
          finalFare === undefined
            ? null
            : Number(finalFare),

        booking:
          booking || null
      }
    });
  };

/*
|--------------------------------------------------------------------------
| Notify User About Counter Offer
|--------------------------------------------------------------------------
*/

const queueCounterOfferNotification =
  async ({
    bookingId,
    counterOfferId,
    userId,
    vendorId,
    amount,
    expiresAt,
    counterOffer = null
  }) => {
    const normalizedBookingId =
      normalizePositiveId(
        bookingId,
        "Booking ID"
      );

    const normalizedCounterOfferId =
      normalizePositiveId(
        counterOfferId,
        "Counter offer ID"
      );

    const normalizedUserId =
      normalizePositiveId(
        userId,
        "User ID"
      );

    const normalizedVendorId =
      normalizePositiveId(
        vendorId,
        "Vendor ID"
      );

    return addBookingNotificationJob({
      jobName:
        BOOKING_NOTIFICATION_JOB_NAMES
          .NOTIFY_COUNTER_OFFER,

      jobId: buildJobId({
        jobName:
          BOOKING_NOTIFICATION_JOB_NAMES
            .NOTIFY_COUNTER_OFFER,
        bookingId:
          normalizedBookingId,
        recipientType:
          "user",
        recipientId:
          normalizedUserId,
        uniqueSuffix:
          normalizedCounterOfferId
      }),

      data: {
        booking_id:
          normalizedBookingId,

        counter_offer_id:
          normalizedCounterOfferId,

        user_id:
          normalizedUserId,

        vendor_id:
          normalizedVendorId,

        amount:
          Number(amount),

        expires_at:
          new Date(
            expiresAt
          ).toISOString(),

        counter_offer:
          counterOffer || null
      }
    });
  };

/*
|--------------------------------------------------------------------------
| Notify Vendor That Counter Offer Was Accepted
|--------------------------------------------------------------------------
*/

const queueCounterOfferAcceptedNotification =
  async ({
    bookingId,
    counterOfferId,
    vendorId,
    userId,
    finalFare
  }) => {
    const normalizedBookingId =
      normalizePositiveId(
        bookingId,
        "Booking ID"
      );

    const normalizedCounterOfferId =
      normalizePositiveId(
        counterOfferId,
        "Counter offer ID"
      );

    const normalizedVendorId =
      normalizePositiveId(
        vendorId,
        "Vendor ID"
      );

    const normalizedUserId =
      normalizePositiveId(
        userId,
        "User ID"
      );

    return addBookingNotificationJob({
      jobName:
        BOOKING_NOTIFICATION_JOB_NAMES
          .NOTIFY_COUNTER_OFFER_ACCEPTED,

      jobId: buildJobId({
        jobName:
          BOOKING_NOTIFICATION_JOB_NAMES
            .NOTIFY_COUNTER_OFFER_ACCEPTED,
        bookingId:
          normalizedBookingId,
        recipientType:
          "vendor",
        recipientId:
          normalizedVendorId,
        uniqueSuffix:
          normalizedCounterOfferId
      }),

      data: {
        booking_id:
          normalizedBookingId,

        counter_offer_id:
          normalizedCounterOfferId,

        vendor_id:
          normalizedVendorId,

        user_id:
          normalizedUserId,

        final_fare:
          Number(finalFare)
      }
    });
  };

/*
|--------------------------------------------------------------------------
| Notify Vendor That Counter Offer Was Rejected
|--------------------------------------------------------------------------
*/

const queueCounterOfferRejectedNotification =
  async ({
    bookingId,
    counterOfferId,
    vendorId,
    userId
  }) => {
    const normalizedBookingId =
      normalizePositiveId(
        bookingId,
        "Booking ID"
      );

    const normalizedCounterOfferId =
      normalizePositiveId(
        counterOfferId,
        "Counter offer ID"
      );

    const normalizedVendorId =
      normalizePositiveId(
        vendorId,
        "Vendor ID"
      );

    const normalizedUserId =
      normalizePositiveId(
        userId,
        "User ID"
      );

    return addBookingNotificationJob({
      jobName:
        BOOKING_NOTIFICATION_JOB_NAMES
          .NOTIFY_COUNTER_OFFER_REJECTED,

      jobId: buildJobId({
        jobName:
          BOOKING_NOTIFICATION_JOB_NAMES
            .NOTIFY_COUNTER_OFFER_REJECTED,
        bookingId:
          normalizedBookingId,
        recipientType:
          "vendor",
        recipientId:
          normalizedVendorId,
        uniqueSuffix:
          normalizedCounterOfferId
      }),

      data: {
        booking_id:
          normalizedBookingId,

        counter_offer_id:
          normalizedCounterOfferId,

        vendor_id:
          normalizedVendorId,

        user_id:
          normalizedUserId
      }
    });
  };

/*
|--------------------------------------------------------------------------
| Notify Driver Assignment
|--------------------------------------------------------------------------
*/

const queueDriverAssignedNotification =
  async ({
    bookingId,
    userId,
    vendorId,
    driverId,
    vehicleId,
    booking = null
  }) => {
    const normalizedBookingId =
      normalizePositiveId(
        bookingId,
        "Booking ID"
      );

    const normalizedUserId =
      normalizePositiveId(
        userId,
        "User ID"
      );

    const normalizedVendorId =
      normalizePositiveId(
        vendorId,
        "Vendor ID"
      );

    const normalizedDriverId =
      normalizePositiveId(
        driverId,
        "Driver ID"
      );

    const normalizedVehicleId =
      normalizePositiveId(
        vehicleId,
        "Vehicle ID"
      );

    return addBookingNotificationJob({
      jobName:
        BOOKING_NOTIFICATION_JOB_NAMES
          .NOTIFY_DRIVER_ASSIGNED,

      jobId: buildJobId({
        jobName:
          BOOKING_NOTIFICATION_JOB_NAMES
            .NOTIFY_DRIVER_ASSIGNED,
        bookingId:
          normalizedBookingId,
        uniqueSuffix:
          normalizedDriverId
      }),

      data: {
        booking_id:
          normalizedBookingId,

        user_id:
          normalizedUserId,

        vendor_id:
          normalizedVendorId,

        driver_id:
          normalizedDriverId,

        vehicle_id:
          normalizedVehicleId,

        booking:
          booking || null
      }
    });
  };

/*
|--------------------------------------------------------------------------
| Notify Booking Status Update
|--------------------------------------------------------------------------
*/

const queueBookingStatusNotification =
  async ({
    bookingId,
    status,
    userId = null,
    vendorId = null,
    driverId = null,
    previousStatus = null,
    remarks = null
  }) => {
    const normalizedBookingId =
      normalizePositiveId(
        bookingId,
        "Booking ID"
      );

    if (
      typeof status !== "string" ||
      !status.trim()
    ) {
      throw new Error(
        "Booking status is required"
      );
    }

    return addBookingNotificationJob({
      jobName:
        BOOKING_NOTIFICATION_JOB_NAMES
          .NOTIFY_STATUS_UPDATED,

      jobId: buildJobId({
        jobName:
          BOOKING_NOTIFICATION_JOB_NAMES
            .NOTIFY_STATUS_UPDATED,
        bookingId:
          normalizedBookingId,
        uniqueSuffix:
          `${status}-${Date.now()}`
      }),

      data: {
        booking_id:
          normalizedBookingId,

        status:
          status.trim(),

        previous_status:
          previousStatus || null,

        user_id:
          normalizeOptionalPositiveId(
            userId,
            "User ID"
          ),

        vendor_id:
          normalizeOptionalPositiveId(
            vendorId,
            "Vendor ID"
          ),

        driver_id:
          normalizeOptionalPositiveId(
            driverId,
            "Driver ID"
          ),

        remarks:
          remarks || null
      }
    });
  };

/*
|--------------------------------------------------------------------------
| Notify Booking Cancellation
|--------------------------------------------------------------------------
*/

const queueBookingCancelledNotification =
  async ({
    bookingId,
    cancelledByType,
    cancelledById,
    userId = null,
    vendorId = null,
    driverId = null,
    reason = null
  }) => {
    const normalizedBookingId =
      normalizePositiveId(
        bookingId,
        "Booking ID"
      );

    return addBookingNotificationJob({
      jobName:
        BOOKING_NOTIFICATION_JOB_NAMES
          .NOTIFY_BOOKING_CANCELLED,

      jobId: buildJobId({
        jobName:
          BOOKING_NOTIFICATION_JOB_NAMES
            .NOTIFY_BOOKING_CANCELLED,
        bookingId:
          normalizedBookingId,
        uniqueSuffix:
          Date.now()
      }),

      data: {
        booking_id:
          normalizedBookingId,

        cancelled_by_type:
          cancelledByType,

        cancelled_by_id:
          normalizeOptionalPositiveId(
            cancelledById,
            "Cancelled by ID"
          ),

        user_id:
          normalizeOptionalPositiveId(
            userId,
            "User ID"
          ),

        vendor_id:
          normalizeOptionalPositiveId(
            vendorId,
            "Vendor ID"
          ),

        driver_id:
          normalizeOptionalPositiveId(
            driverId,
            "Driver ID"
          ),

        reason:
          reason || null
      }
    });
  };

/*
|--------------------------------------------------------------------------
| Notify Booking Expiry
|--------------------------------------------------------------------------
*/

const queueBookingExpiredNotification =
  async ({
    bookingId,
    userId,
    vendorIds = [],
    bookingNumber = null
  }) => {
    const normalizedBookingId =
      normalizePositiveId(
        bookingId,
        "Booking ID"
      );

    const normalizedUserId =
      normalizePositiveId(
        userId,
        "User ID"
      );

    const normalizedVendorIds =
      normalizeVendorIds(
        vendorIds
      );

    return addBookingNotificationJob({
      jobName:
        BOOKING_NOTIFICATION_JOB_NAMES
          .NOTIFY_BOOKING_EXPIRED,

      jobId: buildJobId({
        jobName:
          BOOKING_NOTIFICATION_JOB_NAMES
            .NOTIFY_BOOKING_EXPIRED,
        bookingId:
          normalizedBookingId
      }),

      data: {
        booking_id:
          normalizedBookingId,

        booking_number:
          bookingNumber || null,

        user_id:
          normalizedUserId,

        vendor_ids:
          normalizedVendorIds
      }
    });
  };

/*
|--------------------------------------------------------------------------
| Get Queue Health
|--------------------------------------------------------------------------
*/

const getBookingNotificationQueueHealth =
  async () => {
    const [
      waiting,
      active,
      completed,
      failed,
      delayed,
      paused
    ] = await Promise.all([
      bookingNotificationQueue
        .getWaitingCount(),

      bookingNotificationQueue
        .getActiveCount(),

      bookingNotificationQueue
        .getCompletedCount(),

      bookingNotificationQueue
        .getFailedCount(),

      bookingNotificationQueue
        .getDelayedCount(),

      bookingNotificationQueue
        .getPausedCount()
    ]);

    return {
      queue:
        BOOKING_NOTIFICATION_QUEUE_NAME,

      waiting,
      active,
      completed,
      failed,
      delayed,
      paused
    };
  };

/*
|--------------------------------------------------------------------------
| Queue Event Logging
|--------------------------------------------------------------------------
*/

bookingNotificationQueueEvents.on(
  "active",
  ({ jobId }) => {
    logger.debug(
      {
        queue:
          BOOKING_NOTIFICATION_QUEUE_NAME,
        jobId
      },
      "Booking notification job started"
    );
  }
);

bookingNotificationQueueEvents.on(
  "completed",
  ({ jobId }) => {
    logger.debug(
      {
        queue:
          BOOKING_NOTIFICATION_QUEUE_NAME,
        jobId
      },
      "Booking notification job completed"
    );
  }
);

bookingNotificationQueueEvents.on(
  "failed",
  ({
    jobId,
    failedReason
  }) => {
    logger.error(
      {
        queue:
          BOOKING_NOTIFICATION_QUEUE_NAME,
        jobId,
        failedReason
      },
      "Booking notification job failed"
    );
  }
);

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  BOOKING_NOTIFICATION_QUEUE_NAME,
  BOOKING_NOTIFICATION_JOB_NAMES,

  bookingNotificationQueue,

  addBookingNotificationJob,

  queueNewBookingBroadcast,

  queueVendorAcceptedNotification,

  queueCounterOfferNotification,

  queueCounterOfferAcceptedNotification,

  queueCounterOfferRejectedNotification,

  queueDriverAssignedNotification,

  queueBookingStatusNotification,

  queueBookingCancelledNotification,

  queueBookingExpiredNotification,

  getBookingNotificationQueueHealth
};