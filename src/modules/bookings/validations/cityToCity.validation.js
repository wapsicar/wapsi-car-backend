"use strict";

const {
  z,
  positiveInteger,
  latitude,
  longitude,
  requiredText,
  commonBookingFields,
  strictRequestSchema
} = require("./commonBooking.validation");

const cityToCityBookingBodySchema = z
  .object({
    ...commonBookingFields,

    fromCityId: positiveInteger("From city ID"),
    toCityId: positiveInteger("To city ID"),

    dropAddress: requiredText("Drop address", 500),
    dropLatitude: latitude("Drop latitude"),
    dropLongitude: longitude("Drop longitude")
  })
  .strict()
  .superRefine((data, context) => {
    if (data.fromCityId === data.toCityId) {
      context.addIssue({
        code: "custom",
        path: ["toCityId"],
        message:
          "From city and to city must be different"
      });
    }
  });

const createCityToCityBookingSchema =
  strictRequestSchema(cityToCityBookingBodySchema);

module.exports = {
  cityToCityBookingBodySchema,
  createCityToCityBookingSchema
};
