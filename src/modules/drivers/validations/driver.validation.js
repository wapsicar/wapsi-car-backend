"use strict";
const { z } = require("zod");
const trim = (value) => typeof value === "string" ? value.trim() : value;
const id = z.coerce.number().int().positive();
const name = z.preprocess(trim, z.string().min(2).max(120).regex(/^[\p{L}\p{M} .'-]+$/u));
const mobile = z.preprocess((v) => typeof v === "string" ? v.replace(/[\s()-]/g, "") : v, z.string().regex(/^\+?[0-9]{10,15}$/));
const email = z.preprocess((v) => typeof v === "string" ? v.trim().toLowerCase() : v, z.email().max(190));
const password = z.string().min(8).max(72).regex(/[a-z]/).regex(/[A-Z]/).regex(/[0-9]/).regex(/[^A-Za-z0-9]/);
const cnic = z.preprocess(trim, z.string().regex(/^\d{5}-?\d{7}-?\d$/));
const licence = z.preprocess((v) => typeof v === "string" ? v.trim().toUpperCase() : v, z.string().min(3).max(80).regex(/^[A-Z0-9/-]+$/));
const nullableText = (max) => z.preprocess(trim, z.union([z.string().max(max), z.literal("")]).transform((v) => v || null));
const futureDate = z.iso.date().refine((v) => new Date(`${v}T23:59:59Z`) >= new Date(), "Expiry date cannot be in the past");
const status = z.enum(["pending", "approved", "rejected", "blocked", "inactive"]);
const availability = z.enum(["available", "busy", "offline", "blocked"]);
const paramsSchema = z.object({ params: z.object({ driverId: id }) });
const listSchema = z.object({ query: z.object({ page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20),
  vendor_id: id.optional(), city_id: id.optional(), status: status.optional(), availability_status: availability.optional(), search: z.preprocess(trim, z.string().max(120).optional()) }) });
const fields = { full_name: name, father_name: name.nullable().optional(), mobile, email: email.nullable().optional(), password,
  cnic, cnic_expiry_date: futureDate.nullable().optional(), driving_licence_number: licence, licence_expiry_date: futureDate.nullable().optional(),
  address: nullableText(500).optional(), city_id: id.nullable().optional(), profile_image_url: nullableText(2048).pipe(z.union([z.url(), z.null()])).optional() };
const createSchema = z.object({ body: z.object(fields) });
const updateFields = Object.fromEntries(Object.entries(fields).filter(([key]) => key !== "password").map(([key, value]) => [key, value.optional()]));
const updateSchema = z.object({ params: z.object({ driverId: id }), body: z.object(updateFields).refine((body) => Object.keys(body).length > 0, "At least one driver field is required") });
const statusSchema = z.object({ params: z.object({ driverId: id }), body: z.object({ status }) });
const availabilitySchema = z.object({ params: z.object({ driverId: id }), body: z.object({ availability_status: availability }) });
const resetPasswordSchema = z.object({ params: z.object({ driverId: id }), body: z.object({ password, confirm_password: z.string() }) })
  .superRefine((data, context) => { if (data.body.password !== data.body.confirm_password) context.addIssue({ code: "custom", path: ["body", "confirm_password"], message: "Password confirmation does not match" }); });
module.exports = { paramsSchema, listSchema, createSchema, updateSchema, statusSchema, availabilitySchema, resetPasswordSchema };
