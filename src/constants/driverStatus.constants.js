"use strict";

const DRIVER_STATUSES = Object.freeze({
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  SUSPENDED: "suspended",
  INACTIVE: "inactive"
});

const DRIVER_AVAILABILITY_STATUSES = Object.freeze({
  AVAILABLE: "available",
  BUSY: "busy",
  OFFLINE: "offline"
});

module.exports = {
  DRIVER_STATUSES,
  DRIVER_STATUS_VALUES: Object.freeze(Object.values(DRIVER_STATUSES)),
  DRIVER_AVAILABILITY_STATUSES,
  DRIVER_AVAILABILITY_STATUS_VALUES: Object.freeze(
    Object.values(DRIVER_AVAILABILITY_STATUSES)
  )
};
