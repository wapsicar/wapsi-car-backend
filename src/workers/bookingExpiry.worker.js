"use strict";
const { createWorker } = require("../queues/connection"); const { BOOKING_EXPIRY_QUEUE_NAME, BOOKING_EXPIRY_JOB_NAME } = require("../queues/bookingExpiry.queue");
const expiryJob = require("../jobs/expireBookings.job"); const { queueBookingExpiredNotification } = require("../queues/bookingNotification.queue");
const processBookingExpiry = async (job) => { if (job.name !== BOOKING_EXPIRY_JOB_NAME) throw new Error(`Unsupported booking expiry job: ${job.name}`);
  const result = await expiryJob.run({ bookingId: job.data.booking_id }); if (result.expired) await queueBookingExpiredNotification({ bookingId: result.booking.id,
    userId: result.booking.user_id, bookingNumber: result.booking.booking_number, vendorIds: [] }); return result; };
const createBookingExpiryWorker = () => createWorker(BOOKING_EXPIRY_QUEUE_NAME, processBookingExpiry, { concurrency: Number(process.env.BOOKING_EXPIRY_CONCURRENCY || 5) });
module.exports = { processBookingExpiry, createBookingExpiryWorker };
