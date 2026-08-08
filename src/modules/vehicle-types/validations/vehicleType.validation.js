"use strict";

const { z } = require("zod");
const trim = (value) => typeof value === "string" ? value.trim() : value;
const id = z.coerce.number().int().positive();
const name = z.preprocess(trim, z.string().min(2).max(100).regex(/^[\p{L}\p{M}\p{N} .+'()&/-]+$/u));
const status = z.enum(["active", "inactive"]);
const imageUrl = z.preprocess(trim, z.union([z.url().max(2048), z.literal("")]).transform((value) => value || null));

const vehicleTypeParamsSchema = z.object({ params: z.object({ vehicleTypeId: id }) });
const vehicleTypeListSchema = z.object({ query: z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.preprocess(trim, z.string().max(100).optional()),
  status: status.optional()
}) });
const createFields = {
  vehicle_name: name,
  seating_capacity: z.coerce.number().int().min(1).max(100),
  image_url: imageUrl.optional(),
  sort_order: z.coerce.number().int().min(0).max(10000).default(0),
  status: status.default("active")
};
const updateFields = {
  vehicle_name: name.optional(),
  seating_capacity: z.coerce.number().int().min(1).max(100).optional(),
  image_url: imageUrl.optional(),
  sort_order: z.coerce.number().int().min(0).max(10000).optional(),
  status: status.optional()
};
const createVehicleTypeSchema = z.object({ body: z.object(createFields) });
const updateVehicleTypeSchema = z.object({
  params: z.object({ vehicleTypeId: id }),
  body: z.object(updateFields)
    .refine((body) => Object.keys(body).length > 0, "At least one vehicle type field is required")
});

module.exports = { vehicleTypeParamsSchema, vehicleTypeListSchema, createVehicleTypeSchema, updateVehicleTypeSchema };
