"use strict";

const { randomInt } = require("crypto");
const {
  BOOKING_NUMBER_PREFIXES
} = require("../constants/serviceType.constants");

const formatDatePart = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new TypeError("A valid booking date is required");
  }

  return [
    String(date.getUTCFullYear()).slice(-2),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0")
  ].join("");
};

const generateBookingNumber = (
  serviceType,
  { date = new Date(), randomNumber } = {}
) => {
  const prefix = BOOKING_NUMBER_PREFIXES[serviceType] || "BK";
  const suffix = randomNumber === undefined
    ? randomInt(10000, 100000)
    : Number(randomNumber);

  if (!Number.isSafeInteger(suffix) || suffix < 10000 || suffix > 99999) {
    throw new RangeError("Booking number suffix must contain exactly five digits");
  }

  return `${prefix}-${formatDatePart(date)}-${suffix}`;
};

module.exports = generateBookingNumber;
module.exports.generateBookingNumber = generateBookingNumber;
module.exports.formatDatePart = formatDatePart;
