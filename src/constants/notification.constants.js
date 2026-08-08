"use strict";
const NOTIFICATION_TYPES = Object.freeze({
  BOOKING_CREATED: "booking_created", BOOKING_SEARCHING: "booking_searching", BOOKING_ACCEPTED: "booking_accepted", BOOKING_REJECTED: "booking_rejected",
  COUNTER_OFFER_CREATED: "counter_offer_created", COUNTER_OFFER_ACCEPTED: "counter_offer_accepted", COUNTER_OFFER_REJECTED: "counter_offer_rejected",
  DRIVER_ASSIGNED: "driver_assigned", DRIVER_ON_THE_WAY: "driver_on_the_way", DRIVER_ARRIVED: "driver_arrived", RIDE_STARTED: "ride_started", RIDE_COMPLETED: "ride_completed",
  BOOKING_CANCELLED: "booking_cancelled", BOOKING_EXPIRED: "booking_expired", WALLET_CREDITED: "wallet_credited", WALLET_DEBITED: "wallet_debited",
  LOW_WALLET_BALANCE: "low_wallet_balance", DOCUMENT_EXPIRING: "document_expiring", DOCUMENT_EXPIRED: "document_expired", ACCOUNT_APPROVED: "account_approved",
  ACCOUNT_REJECTED: "account_rejected", SYSTEM: "system"
});
const NOTIFICATION_CHANNELS = Object.freeze({ IN_APP: "in_app", PUSH: "push", EMAIL: "email", SMS: "sms" });
const NOTIFICATION_RECIPIENT_TYPES = Object.freeze({ USER: "user", VENDOR: "vendor", DRIVER: "driver", ADMIN: "admin" });
module.exports = { NOTIFICATION_TYPES, NOTIFICATION_TYPE_VALUES: Object.freeze(Object.values(NOTIFICATION_TYPES)), NOTIFICATION_CHANNELS,
  NOTIFICATION_CHANNEL_VALUES: Object.freeze(Object.values(NOTIFICATION_CHANNELS)), NOTIFICATION_RECIPIENT_TYPES,
  NOTIFICATION_RECIPIENT_TYPE_VALUES: Object.freeze(Object.values(NOTIFICATION_RECIPIENT_TYPES)) };
