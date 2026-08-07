"use strict";

const SERVICE_TYPES = Object.freeze({
  HOURLY_RENTAL: "hourly_rental",
  AIRPORT_PICK_DROP: "airport_pick_drop",
  CITY_TO_CITY: "city_to_city"
});

const SERVICE_TYPE_VALUES = Object.freeze(Object.values(SERVICE_TYPES));

const AIRPORT_TRIP_TYPES = Object.freeze({
  PICKUP: "airport_pickup",
  DROP: "airport_drop"
});

const PACKAGE_TYPES = Object.freeze({
  WITH_FUEL: "with_fuel",
  WITHOUT_FUEL: "without_fuel"
});

const BOOKING_NUMBER_PREFIXES = Object.freeze({
  [SERVICE_TYPES.HOURLY_RENTAL]: "HR",
  [SERVICE_TYPES.AIRPORT_PICK_DROP]: "AP",
  [SERVICE_TYPES.CITY_TO_CITY]: "CT",
  [AIRPORT_TRIP_TYPES.PICKUP]: "AP",
  [AIRPORT_TRIP_TYPES.DROP]: "AD"
});

module.exports = {
  SERVICE_TYPES,
  SERVICE_TYPE_VALUES,
  AIRPORT_TRIP_TYPES,
  AIRPORT_TRIP_TYPE_VALUES: Object.freeze(Object.values(AIRPORT_TRIP_TYPES)),
  PACKAGE_TYPES,
  PACKAGE_TYPE_VALUES: Object.freeze(Object.values(PACKAGE_TYPES)),
  BOOKING_NUMBER_PREFIXES
};
