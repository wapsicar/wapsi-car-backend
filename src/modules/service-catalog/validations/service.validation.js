"use strict";

const { z } = require("zod");
const trim = (value) => typeof value === "string" ? value.trim() : value;
const id = z.coerce.number().int().positive();
const key = z.preprocess(trim, z.string().min(2).max(80).regex(/^[a-z][a-z0-9_]*$/));
const name = z.preprocess(trim, z.string().min(2).max(100).regex(/^[\p{L}\p{M}\p{N} .+'()&/-]+$/u));
const status = z.enum(["active", "inactive"]);
const serviceParamsSchema = z.object({ params: z.object({ serviceId: id }) });
const serviceListSchema = z.object({ query: z.object({
  page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.preprocess(trim, z.string().max(100).optional()), status: status.optional()
}) });
const createServiceSchema = z.object({ body: z.object({ service_key: key, service_name: name, status: status.default("active") }) });
const updateServiceSchema = z.object({ params: z.object({ serviceId: id }), body: z.object({
  service_key: key.optional(), service_name: name.optional(), status: status.optional()
}).refine((body) => Object.keys(body).length > 0, "At least one service field is required") });

module.exports = { serviceParamsSchema, serviceListSchema, createServiceSchema, updateServiceSchema };
