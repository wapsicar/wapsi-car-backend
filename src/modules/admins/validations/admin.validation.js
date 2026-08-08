"use strict";
const { z } = require("zod");
const trim = (value) => typeof value === "string" ? value.trim() : value;
const normalizeEmail = (value) => typeof value === "string" ? value.trim().toLowerCase() : value;
const normalizeMobile = (value) => typeof value === "string" ? value.replace(/[\s()-]/g, "") : value;
const id = z.coerce.number().int().positive();
const name = z.preprocess(trim, z.string().min(2).max(120).regex(/^[\p{L}\p{M} .'-]+$/u));
const email = z.preprocess(normalizeEmail, z.email().max(190));
const mobile = z.preprocess(normalizeMobile, z.string().regex(/^\+?[0-9]{10,15}$/));
const password = z.string().min(8).max(72).regex(/[a-z]/).regex(/[A-Z]/).regex(/[0-9]/).regex(/[^A-Za-z0-9]/);
const status = z.enum(["active", "inactive", "blocked"]);
const adminParamsSchema = z.object({ params: z.object({ adminId: id }) });
const adminListSchema = z.object({ query: z.object({
  page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.preprocess(trim, z.string().max(190).optional()), status: status.optional(), role_id: id.optional()
}) });
const createAdminSchema = z.object({ body: z.object({
  name, email, mobile, password, role_id: id, status: status.default("active")
}) });
const updateAdminSchema = z.object({ params: z.object({ adminId: id }), body: z.object({
  name: name.optional(), email: email.optional(), mobile: mobile.optional(), role_id: id.optional(), status: status.optional()
}).refine((body) => Object.keys(body).length > 0, "At least one admin field is required") });
const updateAdminProfileSchema = z.object({ body: z.object({
  name: name.optional(), email: email.optional(), mobile: mobile.optional()
}).refine((body) => Object.keys(body).length > 0, "At least one profile field is required") });
const resetAdminPasswordSchema = z.object({
  params: z.object({ adminId: id }),
  body: z.object({ password, confirm_password: z.string() })
}).superRefine((data, context) => {
  if (data.body.password !== data.body.confirm_password) {
    context.addIssue({ code: "custom", path: ["body", "confirm_password"], message: "Password confirmation does not match" });
  }
});
module.exports = { adminParamsSchema, adminListSchema, createAdminSchema, updateAdminSchema, updateAdminProfileSchema, resetAdminPasswordSchema };
