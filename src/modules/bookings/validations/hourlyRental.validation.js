"use strict";

const {
  z,
  positiveInteger,
  commonBookingFields,
  strictRequestSchema
} = require("./commonBooking.validation");

const hourlyRentalBodySchema = z.object({
  ...commonBookingFields,

  fromCityId: positiveInteger("Pickup city ID"),

  rentalHours: z.coerce
    .number({
      error: "Rental hours must be a number"
    })
    .int("Rental hours must be an integer")
    .min(5, "Rental hours must be at least 5")
    .max(10, "Rental hours cannot exceed 10"),

  packageType: z.enum(
    ["with_fuel", "without_fuel"],
    {
      error:
        "Package type must be with_fuel or without_fuel"
    }
  )
}).strict();

const createHourlyRentalBookingSchema =
  strictRequestSchema(hourlyRentalBodySchema);

module.exports = {
  hourlyRentalBodySchema,
  createHourlyRentalBookingSchema
};
