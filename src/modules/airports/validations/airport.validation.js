"use strict";

const { z } = require("zod");
const trim = (value) => typeof value === "string" ? value.trim() : value;
const id = z.coerce.number().int().positive();
const name = z.preprocess(trim, z.string().min(3).max(150).regex(/^[\p{L}\p{M}\p{N} .,'()&/-]+$/u));
const code = z.preprocess(trim, z.string().length(3).regex(/^[A-Za-z]{3}$/).transform((value) => value.toUpperCase()));
const status = z.enum(["active", "inactive"]);
const airportParamsSchema = z.object({ params: z.object({ airportId: id }) });
const airportListSchema = z.object({ query: z.object({
  page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.preprocess(trim, z.string().max(150).optional()), status: status.optional()
}) });
const createAirportSchema = z.object({ body: z.object({ airport_name: name, airport_code: code, status: status.default("active") }) });
const updateAirportSchema = z.object({ params: z.object({ airportId: id }), body: z.object({
  airport_name: name.optional(), airport_code: code.optional(), status: status.optional()
}).refine((body) => Object.keys(body).length > 0, "At least one airport field is required") });
module.exports = { airportParamsSchema, airportListSchema, createAirportSchema, updateAirportSchema };
