const {
  createQueue,
  createQueueEvents
} = require("./connection");

const logger = require("../config/logger");

/*
|--------------------------------------------------------------------------
| Queue Configuration
|--------------------------------------------------------------------------
*/

const BOOKING_EXPIRY_QUEUE_NAME =
  "booking-expiry";

const BOOKING_EXPIRY_JOB_NAME =
  "expire-booking";

/*
|--------------------------------------------------------------------------
| Queue Instance
|--------------------------------------------------------------------------
*/

const bookingExpiryQueue =
  createQueue(
    BOOKING_EXPIRY_QUEUE_NAME,
    {
      defaultJobOptions: {
        attempts: 3,

        backoff: {
          type: "exponential",
          delay: 2000
        },

        removeOnComplete: {
          age: 3600,
          count: 1000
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

const bookingExpiryQueueEvents =
  createQueueEvents(
    BOOKING_EXPIRY_QUEUE_NAME
  );

/*
|--------------------------------------------------------------------------
| Helpers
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

const normalizeDate = (
  value,
  fieldName
) => {
  const date =
    value instanceof Date
      ? value
      : new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    throw new Error(
      `${fieldName} must be a valid date`
    );
  }

  return date;
};

const calculateDelay = (
  expiryDate
) => {
  return Math.max(
    expiryDate.getTime() -
      Date.now(),
    0
  );
};

/*
|--------------------------------------------------------------------------
| Booking Expiry Job ID
|--------------------------------------------------------------------------
| Same booking ke duplicate expiry jobs prevent hongi.
|--------------------------------------------------------------------------
*/

const buildBookingExpiryJobId = (
  bookingId
) => {
  return `booking-expiry-${bookingId}`;
};

/*
|--------------------------------------------------------------------------
| Schedule Booking Expiry
|--------------------------------------------------------------------------
*/

const scheduleBookingExpiry =
  async ({
    bookingId,
    expiresAt,
    bookingNumber = null
  }) => {
    const normalizedBookingId =
      normalizePositiveId(
        bookingId,
        "Booking ID"
      );

    const normalizedExpiry =
      normalizeDate(
        expiresAt,
        "Booking expiry time"
      );

    const delay =
      calculateDelay(
        normalizedExpiry
      );

    const jobId =
      buildBookingExpiryJobId(
        normalizedBookingId
      );

    /*
    |--------------------------------------------------------------------------
    | Existing Job Handling
    |--------------------------------------------------------------------------
    | Booking expiry time change ho to purana delayed job remove karke naya
    | schedule hoga.
    |--------------------------------------------------------------------------
    */

    const existingJob =
      await bookingExpiryQueue.getJob(
        jobId
      );

    if (existingJob) {
      const currentState =
        await existingJob.getState();

      if (
        [
          "delayed",
          "waiting",
          "paused"
        ].includes(currentState)
      ) {
        await existingJob.remove();

        logger.debug(
          {
            bookingId:
              normalizedBookingId,
            jobId,
            previousState:
              currentState
          },
          "Existing booking expiry job removed before rescheduling"
        );
      } else {
        logger.warn(
          {
            bookingId:
              normalizedBookingId,
            jobId,
            currentState
          },
          "Booking expiry job could not be replaced because it is already processing or completed"
        );

        return existingJob;
      }
    }

    const job =
      await bookingExpiryQueue.add(
        BOOKING_EXPIRY_JOB_NAME,
        {
          booking_id:
            normalizedBookingId,

          booking_number:
            bookingNumber || null,

          expires_at:
            normalizedExpiry.toISOString(),

          scheduled_at:
            new Date().toISOString()
        },
        {
          jobId,
          delay
        }
      );

    logger.info(
      {
        queue:
          BOOKING_EXPIRY_QUEUE_NAME,
        jobId: job.id,
        bookingId:
          normalizedBookingId,
        bookingNumber:
          bookingNumber || null,
        expiresAt:
          normalizedExpiry.toISOString(),
        delayMs: delay
      },
      "Booking expiry job scheduled successfully"
    );

    return job;
  };

/*
|--------------------------------------------------------------------------
| Cancel Booking Expiry Job
|--------------------------------------------------------------------------
| Vendor booking accept kar le ya user booking cancel kare to delayed expiry
| job remove ki ja sakti hai.
|--------------------------------------------------------------------------
*/

const cancelBookingExpiry =
  async (bookingId) => {
    const normalizedBookingId =
      normalizePositiveId(
        bookingId,
        "Booking ID"
      );

    const jobId =
      buildBookingExpiryJobId(
        normalizedBookingId
      );

    const job =
      await bookingExpiryQueue.getJob(
        jobId
      );

    if (!job) {
      return {
        removed: false,
        reason:
          "BOOKING_EXPIRY_JOB_NOT_FOUND"
      };
    }

    const state =
      await job.getState();

    if (
      ![
        "delayed",
        "waiting",
        "paused"
      ].includes(state)
    ) {
      return {
        removed: false,
        reason:
          "BOOKING_EXPIRY_JOB_NOT_REMOVABLE",
        state
      };
    }

    await job.remove();

    logger.info(
      {
        bookingId:
          normalizedBookingId,
        jobId,
        state
      },
      "Booking expiry job cancelled successfully"
    );

    return {
      removed: true,
      job_id: jobId
    };
  };

/*
|--------------------------------------------------------------------------
| Get Booking Expiry Job
|--------------------------------------------------------------------------
*/

const getBookingExpiryJob =
  async (bookingId) => {
    const normalizedBookingId =
      normalizePositiveId(
        bookingId,
        "Booking ID"
      );

    const jobId =
      buildBookingExpiryJobId(
        normalizedBookingId
      );

    const job =
      await bookingExpiryQueue.getJob(
        jobId
      );

    if (!job) {
      return null;
    }

    const state =
      await job.getState();

    return {
      id: job.id,
      name: job.name,
      data: job.data,
      state,
      delay: job.delay,
      timestamp: job.timestamp,
      attempts_made:
        job.attemptsMade,
      processed_on:
        job.processedOn || null,
      finished_on:
        job.finishedOn || null
    };
  };

/*
|--------------------------------------------------------------------------
| Reschedule Booking Expiry
|--------------------------------------------------------------------------
*/

const rescheduleBookingExpiry =
  async ({
    bookingId,
    expiresAt,
    bookingNumber = null
  }) => {
    await cancelBookingExpiry(
      bookingId
    );

    return scheduleBookingExpiry({
      bookingId,
      expiresAt,
      bookingNumber
    });
  };

/*
|--------------------------------------------------------------------------
| Queue Health
|--------------------------------------------------------------------------
*/

const getBookingExpiryQueueHealth =
  async () => {
    const [
      waiting,
      active,
      completed,
      failed,
      delayed,
      paused
    ] =
      await Promise.all([
        bookingExpiryQueue.getWaitingCount(),
        bookingExpiryQueue.getActiveCount(),
        bookingExpiryQueue.getCompletedCount(),
        bookingExpiryQueue.getFailedCount(),
        bookingExpiryQueue.getDelayedCount(),
        bookingExpiryQueue.getPausedCount()
      ]);

    return {
      queue:
        BOOKING_EXPIRY_QUEUE_NAME,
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

bookingExpiryQueueEvents.on(
  "delayed",
  ({ jobId, delay }) => {
    logger.debug(
      {
        queue:
          BOOKING_EXPIRY_QUEUE_NAME,
        jobId,
        delay
      },
      "Booking expiry job delayed"
    );
  }
);

bookingExpiryQueueEvents.on(
  "active",
  ({ jobId }) => {
    logger.debug(
      {
        queue:
          BOOKING_EXPIRY_QUEUE_NAME,
        jobId
      },
      "Booking expiry job started"
    );
  }
);

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  BOOKING_EXPIRY_QUEUE_NAME,
  BOOKING_EXPIRY_JOB_NAME,

  bookingExpiryQueue,

  buildBookingExpiryJobId,
  scheduleBookingExpiry,
  cancelBookingExpiry,
  rescheduleBookingExpiry,
  getBookingExpiryJob,
  getBookingExpiryQueueHealth
};