"use strict";

const {
  z,
  positiveInteger,
  latitude,
  longitude,
  requiredText,
  optionalText,
  commonBookingFields,
  strictRequestSchema
} = require("./commonBooking.validation");

const airportBookingBodySchema = z.object({
  ...commonBookingFields,

  fromCityId: positiveInteger("Pickup city ID"),
  airportId: positiveInteger("Airport ID"),

  airportTripType: z.enum(
    ["airport_pickup", "airport_drop"],
    {
      error:
        "Airport trip type must be airport_pickup or airport_drop"
    }
  ),

  dropAddress: requiredText("Drop address", 500),
  dropLatitude: latitude("Drop latitude"),
  dropLongitude: longitude("Drop longitude"),

  flightNumber: optionalText(
    "Flight number",
    100
  )
}).strict();

const createAirportBookingSchema =
  strictRequestSchema(airportBookingBodySchema);

module.exports = {
  airportBookingBodySchema,
  createAirportBookingSchema
};
