"use strict";

const VENDOR_REQUEST_STATUSES = Object.freeze({
  PENDING: "pending",
  COUNTER_OFFERED: "counter_offered",
  ACCEPTED: "accepted",
  REJECTED: "rejected",
  EXPIRED: "expired",
  CANCELLED: "cancelled"
});

module.exports = {
  VENDOR_REQUEST_STATUSES,
  VENDOR_REQUEST_STATUS_VALUES: Object.freeze(
    Object.values(VENDOR_REQUEST_STATUSES)
  )
};
