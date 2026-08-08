"use strict";
const { z } = require("zod");
const trim = (value) => typeof value === "string" ? value.trim() : value;
const id = z.coerce.number().int().positive();
const text = (min, max) => z.preprocess(trim, z.string().min(min).max(max));
const nullableText = (max) => z.preprocess(trim, z.union([z.string().max(max), z.literal("")]).transform((value) => value || null));
const vehicleStatus = z.enum(["pending", "approved", "rejected", "blocked", "inactive"]);
const availabilityStatus = z.enum(["available", "busy", "inactive", "blocked"]);
const acStatus = z.enum(["available", "not_available", "not_working"]);
const booleanQuery = z.preprocess((value) => {
  if (value === "true" || value === "1") return true;
  if (value === "false" || value === "0") return false;
  return value;
}, z.boolean());
const paramsSchema = z.object({ params: z.object({ vehicleId: id }) });
const listSchema = z.object({ query: z.object({
  page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20),
  vendor_id: id.optional(), vehicle_type_id: id.optional(), status: vehicleStatus.optional(),
  availability_status: availabilityStatus.optional(), ac_status: acStatus.optional(),
  only_assignable: booleanQuery.optional(), search: z.preprocess(trim, z.string().max(120).optional())
}) });
const fields = {
  vehicle_type_id: id, make: text(1, 80), model: text(1, 80), model_year: z.coerce.number().int().min(1950).max(new Date().getFullYear() + 1).nullable().optional(),
  registration_number: z.preprocess((v) => typeof v === "string" ? v.trim().toUpperCase().replace(/\s+/g, "") : v, z.string().min(3).max(30).regex(/^[A-Z0-9-]+$/)),
  color: nullableText(50).optional(), owner_name: nullableText(120).optional(), seating_capacity: z.coerce.number().int().min(1).max(100).nullable().optional(),
  ac_status: acStatus.default("available"), front_image_url: nullableText(2048).pipe(z.union([z.url(), z.null()])).optional(),
  back_image_url: nullableText(2048).pipe(z.union([z.url(), z.null()])).optional()
};
const createSchema = z.object({ body: z.object(fields) });
const updateSchema = z.object({ params: z.object({ vehicleId: id }), body: z.object(Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value.optional()])))
  .refine((body) => Object.keys(body).length > 0, "At least one vehicle field is required") });
const statusSchema = z.object({ params: z.object({ vehicleId: id }), body: z.object({ status: vehicleStatus }) });
const availabilitySchema = z.object({ params: z.object({ vehicleId: id }), body: z.object({ availability_status: availabilityStatus }) });
module.exports = { paramsSchema, listSchema, createSchema, updateSchema, statusSchema, availabilitySchema };
