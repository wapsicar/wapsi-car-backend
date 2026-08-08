"use strict";

const {
  z
} = require("zod");

const toNumber = (value) => {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return value;
  }

  return Number(value);
};

const positiveInteger = (
  label,
  { min = 1, max = Number.MAX_SAFE_INTEGER } = {}
) => {
  const numberSchema = z
    .number({
      message:
        `${label} must be a number`
    })
    .int(
      `${label} must be an integer`
    )
    .min(
      min,
      `${label} must be at least ${min}`
    )
    .max(
      max,
      `${label} must not exceed ${max}`
    );

  return z.preprocess(
    toNumber,
    numberSchema
  );
};

const nonNegativeInteger = (
  label
) =>
  z.preprocess(
    toNumber,
    z
      .number({
        message:
          `${label} must be a number`
      })
      .int(
        `${label} must be an integer`
      )
      .min(
        0,
        `${label} cannot be negative`
      )
  );

const money = (
  label
) =>
  z.preprocess(
    toNumber,
    z
      .number({
        message:
          `${label} must be a number`
      })
      .positive(
        `${label} must be greater than zero`
      )
      .max(
        100000000,
        `${label} exceeds the allowed limit`
      )
  );

const latitude = z.preprocess(
  toNumber,
  z
    .number({
      message:
        "Latitude must be a number"
    })
    .min(-90)
    .max(90)
);

const longitude = z.preprocess(
  toNumber,
  z
    .number({
      message:
        "Longitude must be a number"
    })
    .min(-180)
    .max(180)
);

const requiredAddress = z
  .string({
    message:
      "Address is required"
  })
  .trim()
  .min(
    3,
    "Address must contain at least 3 characters"
  )
  .max(
    500,
    "Address must not exceed 500 characters"
  );

const optionalAddress = z
  .union([
    requiredAddress,
    z.null(),
    z.undefined()
  ])
  .optional();

const optionalNotes = z
  .union([
    z
      .string()
      .trim()
      .max(
        1000,
        "Notes must not exceed 1000 characters"
      ),
    z.null(),
    z.undefined()
  ])
  .optional();

const commonFields = {
  serviceId:
    positiveInteger("Service ID"),
  vehicleTypeId:
    positiveInteger(
      "Vehicle type ID"
    ),
  fromCityId:
    positiveInteger("From city ID"),
  pickupAddress:
    requiredAddress,
  pickupLatitude:
    latitude,
  pickupLongitude:
    longitude,
  passengers:
    positiveInteger("Passengers")
      .default(1),
  luggage:
    nonNegativeInteger("Luggage")
      .default(0),
  userOfferedFare:
    money("User offered fare"),
  notes:
    optionalNotes
};

const hourlyRentalBody = z
  .object({
    ...commonFields,
    dropAddress:
      optionalAddress,
    dropLatitude:
      latitude
        .nullable()
        .optional(),
    dropLongitude:
      longitude
        .nullable()
        .optional(),
    rentalHours:
      positiveInteger(
        "Rental hours",
        { min: 5, max: 10 }
      ),
    packageType:
      z.enum([
        "with_fuel",
        "without_fuel"
      ])
  })
  .strict();

const airportBody = z
  .object({
    ...commonFields,
    airportId:
      positiveInteger("Airport ID"),
    airportTripType:
      z.enum([
        "airport_pickup",
        "airport_drop"
      ]),
    dropAddress:
      requiredAddress,
    dropLatitude:
      latitude,
    dropLongitude:
      longitude,
    flightNumber:
      z
        .union([
          z
            .string()
            .trim()
            .max(
              50,
              "Flight number must not exceed 50 characters"
            ),
          z.null(),
          z.undefined()
        ])
        .optional()
  })
  .strict();

const cityToCityBody = z
  .object({
    ...commonFields,
    toCityId:
      positiveInteger("To city ID"),
    dropAddress:
      requiredAddress,
    dropLatitude:
      latitude,
    dropLongitude:
      longitude
  })
  .strict()
  .superRefine(
    (
      body,
      context
    ) => {
      if (
        body.fromCityId ===
        body.toCityId
      ) {
        context.addIssue({
          code:
            z.ZodIssueCode.custom,
          path: [
            "toCityId"
          ],
          message:
            "From city and to city must be different"
        });
      }
    }
  );

const wrapBody = (body) =>
  z.object({
    body,
    params:
      z.object({})
        .passthrough()
        .default({}),
    query:
      z.object({})
        .passthrough()
        .default({})
  });

module.exports = {
  createHourlyRentalBookingSchema:
    wrapBody(hourlyRentalBody),
  createAirportBookingSchema:
    wrapBody(airportBody),
  createCityToCityBookingSchema:
    wrapBody(cityToCityBody)
};
