"use strict";

const { z } = require("zod");

const trimText = (value) => typeof value === "string" ? value.trim() : value;
const nameField = (label) => z.preprocess(
  trimText,
  z.string().min(2, `${label} must contain at least 2 characters`)
    .max(100, `${label} must not exceed 100 characters`)
    .regex(/^[\p{L}\p{M} .'-]+$/u, `${label} contains invalid characters`)
);
const statusField = z.enum(["active", "inactive"]);
const cityIdField = z.coerce.number().int().positive();

const cityParamsSchema = z.object({
  params: z.object({ cityId: cityIdField })
});

const cityListSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    search: z.preprocess(trimText, z.string().max(100).optional()),
    status: statusField.optional()
  })
});

const createCitySchema = z.object({
  body: z.object({
    city_name: nameField("City name"),
    province_name: nameField("Province name"),
    status: statusField.default("active")
  })
});

const updateCitySchema = z.object({
  params: z.object({ cityId: cityIdField }),
  body: z.object({
    city_name: nameField("City name").optional(),
    province_name: nameField("Province name").optional(),
    status: statusField.optional()
  }).refine((body) => Object.keys(body).length > 0, {
    message: "At least one city field is required"
  })
});

module.exports = {
  cityParamsSchema,
  cityListSchema,
  createCitySchema,
  updateCitySchema
};
