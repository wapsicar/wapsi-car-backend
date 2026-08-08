"use strict";
const { createWorker } = require("../queues/connection");
const { BOOKING_NOTIFICATION_QUEUE_NAME, BOOKING_NOTIFICATION_JOB_NAMES: JOB } = require("../queues/bookingNotification.queue");
const notificationService = require("../modules/notifications/services/notification.service");
const { enqueuePushNotification } = require("../queues/pushNotification.queue");

const recipient = (recipientType, recipientId, title, message, notificationType, data) => ({ recipientType, recipientId, title, message, notificationType, data });
const compactRecipients = (items) => items.filter(({ recipientId }) => Number.isInteger(Number(recipientId)) && Number(recipientId) > 0);

const buildRecipients = ({ name, data }) => {
  const bookingData = { booking_id: data.booking_id, ...data };
  switch (name) {
    case JOB.BROADCAST_NEW_BOOKING:
      return compactRecipients((data.vendor_ids || []).map((id) => recipient("vendor", id, "New booking request", "A new booking is available in your service area.", "new_booking", bookingData)));
    case JOB.NOTIFY_VENDOR_ACCEPTED:
      return [recipient("user", data.user_id, "Booking accepted", "A vendor has accepted your booking request.", "booking_accepted", bookingData)];
    case JOB.NOTIFY_COUNTER_OFFER:
      return [recipient("user", data.user_id, "New counter offer", "A vendor has sent a counter offer for your booking.", "counter_offer_received", bookingData)];
    case JOB.NOTIFY_COUNTER_OFFER_ACCEPTED:
      return [recipient("vendor", data.vendor_id, "Counter offer accepted", "The customer accepted your counter offer.", "counter_offer_accepted", bookingData)];
    case JOB.NOTIFY_COUNTER_OFFER_REJECTED:
      return [recipient("vendor", data.vendor_id, "Counter offer declined", "The customer declined your counter offer.", "counter_offer_rejected", bookingData)];
    case JOB.NOTIFY_DRIVER_ASSIGNED:
      return compactRecipients([
        recipient("user", data.user_id, "Driver assigned", "A driver and vehicle have been assigned to your booking.", "driver_assigned", bookingData),
        recipient("driver", data.driver_id, "New trip assigned", "You have been assigned a new trip.", "trip_assigned", bookingData)
      ]);
    case JOB.NOTIFY_STATUS_UPDATED: {
      const status = String(data.status || "updated").replace(/_/g, " ");
      return compactRecipients([
        recipient("user", data.user_id, "Booking status updated", `Your booking status is now ${status}.`, "booking_status_updated", bookingData),
        recipient("vendor", data.vendor_id, "Booking status updated", `Booking status is now ${status}.`, "booking_status_updated", bookingData),
        recipient("driver", data.driver_id, "Trip status updated", `Trip status is now ${status}.`, "booking_status_updated", bookingData)
      ]);
    }
    case JOB.NOTIFY_BOOKING_CANCELLED:
      return compactRecipients([
        recipient("user", data.user_id, "Booking cancelled", "The booking has been cancelled.", "booking_cancelled", bookingData),
        recipient("vendor", data.vendor_id, "Booking cancelled", "The booking has been cancelled.", "booking_cancelled", bookingData),
        recipient("driver", data.driver_id, "Trip cancelled", "The assigned trip has been cancelled.", "booking_cancelled", bookingData)
      ]).filter(({ recipientType, recipientId }) => recipientType !== data.cancelled_by_type || Number(recipientId) !== Number(data.cancelled_by_id));
    case JOB.NOTIFY_BOOKING_EXPIRED:
      return compactRecipients([
        recipient("user", data.user_id, "Booking expired", "Your booking request expired without an acceptance.", "booking_expired", bookingData),
        ...(data.vendor_ids || []).map((id) => recipient("vendor", id, "Booking expired", "A booking request is no longer available.", "booking_expired", bookingData))
      ]);
    default:
      throw new Error(`Unsupported booking notification job: ${name}`);
  }
};

const processBookingNotification = async (job) => {
  const recipients = buildRecipients(job);
  for (const item of recipients) {
    const deduplicationKey = `booking-job-${job.id}-${item.recipientType}-${item.recipientId}`;
    await notificationService.create({ recipientType: item.recipientType, recipientId: Number(item.recipientId), type: item.notificationType, title: item.title, message: item.message, data: item.data, deduplicationKey });
    await enqueuePushNotification({ recipientType: item.recipientType, recipientId: Number(item.recipientId), title: item.title, body: item.message, data: item.data, deduplicationKey });
  }
  return { delivered: recipients.length };
};

const createBookingNotificationWorker = () => createWorker(BOOKING_NOTIFICATION_QUEUE_NAME, processBookingNotification, { concurrency: Number(process.env.BOOKING_NOTIFICATION_CONCURRENCY || 10) });
module.exports = { buildRecipients, processBookingNotification, createBookingNotificationWorker };
