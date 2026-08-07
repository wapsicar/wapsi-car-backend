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

const COUNTER_OFFER_EXPIRY_QUEUE =
  "counter-offer-expiry";

const COUNTER_OFFER_EXPIRY_JOB =
  "expire-counter-offer";

/*
|--------------------------------------------------------------------------
| Queue Instance
|--------------------------------------------------------------------------
*/

const counterOfferExpiryQueue =
  createQueue(
    COUNTER_OFFER_EXPIRY_QUEUE,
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

const queueEvents =
  createQueueEvents(
    COUNTER_OFFER_EXPIRY_QUEUE
  );

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

const normalizeId = (
  value,
  field
) => {
  const id = Number(value);

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    throw new Error(
      `${field} must be a positive integer`
    );
  }

  return id;
};

const normalizeDate = (
  value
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
      "Invalid expiry date"
    );
  }

  return date;
};

const calculateDelay = (
  expiry
) => {
  return Math.max(
    expiry.getTime() -
      Date.now(),
    0
  );
};

const buildJobId = (
  counterOfferId
) =>
  `counter-offer-expiry-${counterOfferId}`;

/*
|--------------------------------------------------------------------------
| Schedule Counter Offer Expiry
|--------------------------------------------------------------------------
*/

const scheduleCounterOfferExpiry =
  async ({
    counterOfferId,
    bookingId,
    vendorId,
    expiresAt
  }) => {
    counterOfferId =
      normalizeId(
        counterOfferId,
        "Counter offer ID"
      );

    bookingId =
      normalizeId(
        bookingId,
        "Booking ID"
      );

    vendorId =
      normalizeId(
        vendorId,
        "Vendor ID"
      );

    expiresAt =
      normalizeDate(
        expiresAt
      );

    const delay =
      calculateDelay(
        expiresAt
      );

    const jobId =
      buildJobId(
        counterOfferId
      );

    const existingJob =
      await counterOfferExpiryQueue.getJob(
        jobId
      );

    if (existingJob) {
      const state =
        await existingJob.getState();

      if (
        [
          "waiting",
          "delayed",
          "paused"
        ].includes(state)
      ) {
        await existingJob.remove();
      }
    }

    const job =
      await counterOfferExpiryQueue.add(
        COUNTER_OFFER_EXPIRY_JOB,
        {
          counter_offer_id:
            counterOfferId,

          booking_id:
            bookingId,

          vendor_id:
            vendorId,

          expires_at:
            expiresAt.toISOString()
        },
        {
          jobId,
          delay
        }
      );

    logger.info(
      {
        counterOfferId,
        bookingId,
        vendorId,
        delay
      },
      "Counter offer expiry scheduled"
    );

    return job;
  };

/*
|--------------------------------------------------------------------------
| Cancel Counter Offer Expiry
|--------------------------------------------------------------------------
*/

const cancelCounterOfferExpiry =
  async (
    counterOfferId
  ) => {
    counterOfferId =
      normalizeId(
        counterOfferId,
        "Counter offer ID"
      );

    const job =
      await counterOfferExpiryQueue.getJob(
        buildJobId(
          counterOfferId
        )
      );

    if (!job) {
      return false;
    }

    const state =
      await job.getState();

    if (
      [
        "waiting",
        "delayed",
        "paused"
      ].includes(state)
    ) {
      await job.remove();

      logger.info(
        {
          counterOfferId
        },
        "Counter offer expiry cancelled"
      );

      return true;
    }

    return false;
  };

/*
|--------------------------------------------------------------------------
| Queue Health
|--------------------------------------------------------------------------
*/

const getQueueHealth =
  async () => {
    const [
      waiting,
      active,
      delayed,
      completed,
      failed
    ] =
      await Promise.all([
        counterOfferExpiryQueue.getWaitingCount(),
        counterOfferExpiryQueue.getActiveCount(),
        counterOfferExpiryQueue.getDelayedCount(),
        counterOfferExpiryQueue.getCompletedCount(),
        counterOfferExpiryQueue.getFailedCount()
      ]);

    return {
      queue:
        COUNTER_OFFER_EXPIRY_QUEUE,
      waiting,
      active,
      delayed,
      completed,
      failed
    };
  };

/*
|--------------------------------------------------------------------------
| Queue Events
|--------------------------------------------------------------------------
*/

queueEvents.on(
  "active",
  ({ jobId }) => {
    logger.debug(
      { jobId },
      "Counter offer expiry worker started"
    );
  }
);

queueEvents.on(
  "completed",
  ({ jobId }) => {
    logger.debug(
      { jobId },
      "Counter offer expiry worker completed"
    );
  }
);

queueEvents.on(
  "failed",
  ({
    jobId,
    failedReason
  }) => {
    logger.error(
      {
        jobId,
        failedReason
      },
      "Counter offer expiry worker failed"
    );
  }
);

/*
|--------------------------------------------------------------------------
| Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  COUNTER_OFFER_EXPIRY_QUEUE,
  COUNTER_OFFER_EXPIRY_JOB,

  counterOfferExpiryQueue,

  scheduleCounterOfferExpiry,
  cancelCounterOfferExpiry,
  getQueueHealth
};