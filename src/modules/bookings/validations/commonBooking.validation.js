"use strict";

const { z } = require("zod");

const emptyObjectSchema = z
  .object({})
  .strict();

const positiveInteger = (label) =>
  z.coerce
    .number({
      error: `${label} must be a number`
    })
    .int(`${label} must be an integer`)
    .positive(`${label} must be greater than zero`);

const nonNegativeInteger = (label) =>
  z.coerce
    .number({
      error: `${label} must be a number`
    })
    .int(`${label} must be an integer`)
    .min(0, `${label} cannot be negative`);

const money = (label) =>
  z.coerce
    .number({
      error: `${label} must be a number`
    })
    .finite(`${label} must be finite`)
    .min(1, `${label} must be at least 1`)
    .max(
      999999999.99,
      `${label} exceeds the maximum allowed amount`
    );

const latitude = (label) =>
  z.coerce
    .number({
      error: `${label} must be a number`
    })
    .finite(`${label} must be finite`)
    .min(-90, `${label} must be between -90 and 90`)
    .max(90, `${label} must be between -90 and 90`);

const longitude = (label) =>
  z.coerce
    .number({
      error: `${label} must be a number`
    })
    .finite(`${label} must be finite`)
    .min(-180, `${label} must be between -180 and 180`)
    .max(180, `${label} must be between -180 and 180`);

const requiredText = (label, maximumLength) =>
  z
    .string({
      error: `${label} is required`
    })
    .trim()
    .min(1, `${label} is required`)
    .max(
      maximumLength,
      `${label} cannot exceed ${maximumLength} characters`
    );

const optionalText = (label, maximumLength) =>
  z
    .string({
      error: `${label} must be text`
    })
    .trim()
    .max(
      maximumLength,
      `${label} cannot exceed ${maximumLength} characters`
    )
    .transform((value) => value || null)
    .nullable()
    .optional();

const commonBookingFields = {
  serviceId: positiveInteger("Service ID"),
  vehicleTypeId: positiveInteger("Vehicle type ID"),

  pickupAddress: requiredText("Pickup address", 500),
  pickupLatitude: latitude("Pickup latitude"),
  pickupLongitude: longitude("Pickup longitude"),

  passengers: positiveInteger("Passengers")
    .max(100, "Passengers cannot exceed 100")
    .default(1),

  luggage: nonNegativeInteger("Luggage")
    .max(100, "Luggage cannot exceed 100")
    .default(0),

  userOfferedFare: money("User offered fare"),
  notes: optionalText("Notes", 1000)
};

const strictRequestSchema = (bodySchema) =>
  z.object({
    body: bodySchema,
    params: emptyObjectSchema.optional().default({}),
    query: emptyObjectSchema.optional().default({})
  });

module.exports = {
  z,
  positiveInteger,
  nonNegativeInteger,
  money,
  latitude,
  longitude,
  requiredText,
  optionalText,
  commonBookingFields,
  strictRequestSchema
};
