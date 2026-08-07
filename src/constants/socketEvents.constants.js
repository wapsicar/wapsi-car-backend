"use strict";

const BOOKING_SOCKET_EVENTS = Object.freeze({
  SUBSCRIBE: "booking:subscribe",
  UNSUBSCRIBE: "booking:unsubscribe",
  NEW_BOOKING: "booking:new",
  SEARCHING: "booking:searching",
  VENDOR_ACCEPTED: "booking:vendor-accepted",
  VENDOR_REJECTED: "booking:vendor-rejected",
  COUNTER_OFFER_CREATED: "booking:counter-offer-created",
  COUNTER_OFFER_ACCEPTED: "booking:counter-offer-accepted",
  COUNTER_OFFER_REJECTED: "booking:counter-offer-rejected",
  DRIVER_ASSIGNED: "booking:driver-assigned",
  STATUS_UPDATED: "booking:status-updated",
  CANCELLED: "booking:cancelled",
  EXPIRED: "booking:expired",
  REQUEST_SYNC: "booking:request-sync",
  SYNC_REQUIRED: "booking:sync-required",
  ERROR: "booking:error"
});

const WALLET_SOCKET_EVENTS = Object.freeze({
  SUBSCRIBE: "wallet:subscribe",
  UNSUBSCRIBE: "wallet:unsubscribe",
  REQUEST_SYNC: "wallet:request-sync",
  BALANCE_UPDATED: "wallet:balance-updated",
  CREDITED: "wallet:credited",
  DEBITED: "wallet:debited",
  COMMISSION_DEDUCTED: "wallet:commission-deducted",
  REFUNDED: "wallet:refunded",
  ADJUSTED: "wallet:adjusted",
  LOW_BALANCE: "wallet:low-balance",
  ERROR: "wallet:error"
});

const NOTIFICATION_SOCKET_EVENTS = Object.freeze({
  SUBSCRIBE: "notification:subscribe",
  UNSUBSCRIBE: "notification:unsubscribe",
  NEW: "notification:new",
  READ: "notification:read",
  READ_ALL: "notification:read-all",
  DELETE: "notification:delete",
  COUNT: "notification:count",
  SYNC: "notification:sync"
});

module.exports = {
  BOOKING_SOCKET_EVENTS,
  WALLET_SOCKET_EVENTS,
  NOTIFICATION_SOCKET_EVENTS
};
