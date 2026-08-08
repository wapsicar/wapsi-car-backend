"use strict";

const VEHICLE_STATUSES = Object.freeze({
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  SUSPENDED: "suspended",
  INACTIVE: "inactive"
});

const VEHICLE_AVAILABILITY_STATUSES = Object.freeze({
  AVAILABLE: "available",
  BUSY: "busy",
  MAINTENANCE: "maintenance",
  OFFLINE: "offline"
});

module.exports = {
  VEHICLE_STATUSES,
  VEHICLE_STATUS_VALUES: Object.freeze(Object.values(VEHICLE_STATUSES)),
  VEHICLE_AVAILABILITY_STATUSES,
  VEHICLE_AVAILABILITY_STATUS_VALUES: Object.freeze(
    Object.values(VEHICLE_AVAILABILITY_STATUSES)
  )
};
