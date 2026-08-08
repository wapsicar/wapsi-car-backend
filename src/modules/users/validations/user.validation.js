"use strict";
const { z } = require("zod");
const trim = (value) => typeof value === "string" ? value.trim() : value;
const emailNormalize = (value) => typeof value === "string" ? value.trim().toLowerCase() : value;
const mobileNormalize = (value) => typeof value === "string" ? value.replace(/[\s()-]/g, "") : value;
const id = z.coerce.number().int().positive();
const status = z.enum(["active", "inactive", "blocked"]);
const userParamsSchema = z.object({ params: z.object({ userId: id }) });
const userListSchema = z.object({ query: z.object({ page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20), search: z.preprocess(trim, z.string().max(190).optional()), status: status.optional() }) });
const updateUserStatusSchema = z.object({ params: z.object({ userId: id }), body: z.object({ status }) });
const updateUserProfileSchema = z.object({ body: z.object({
  full_name: z.preprocess(trim, z.string().min(2).max(120).regex(/^[\p{L}\p{M} .'-]+$/u)).optional(),
  mobile: z.preprocess(mobileNormalize, z.string().regex(/^\+?[0-9]{10,15}$/)).optional(),
  email: z.preprocess(emailNormalize, z.union([z.email().max(190), z.literal("")]).transform((value) => value || null)).optional(),
  profile_image_url: z.preprocess(trim, z.union([z.url().max(2048), z.literal("")]).transform((value) => value || null)).optional()
}).refine((body) => Object.keys(body).length > 0, "At least one profile field is required") });
module.exports = { userParamsSchema, userListSchema, updateUserStatusSchema, updateUserProfileSchema };
