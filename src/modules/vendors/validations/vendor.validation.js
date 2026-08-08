"use strict";
const { z } = require("zod");
const trim = (value) => typeof value === "string" ? value.trim() : value;
const emailNormalize = (value) => typeof value === "string" ? value.trim().toLowerCase() : value;
const mobileNormalize = (value) => typeof value === "string" ? value.replace(/[\s()-]/g, "") : value;
const id = z.coerce.number().int().positive();
const name = z.preprocess(trim, z.string().min(2).max(150).regex(/^[\p{L}\p{M}\p{N} .&'()/-]+$/u));
const personName = z.preprocess(trim, z.string().min(2).max(120).regex(/^[\p{L}\p{M} .'-]+$/u));
const mobile = z.preprocess(mobileNormalize, z.string().regex(/^\+?[0-9]{10,15}$/));
const email = z.preprocess(emailNormalize, z.email().max(190));
const password = z.string().min(8).max(72).regex(/[a-z]/).regex(/[A-Z]/).regex(/[0-9]/).regex(/[^A-Za-z0-9]/);
const cnic = z.preprocess(trim, z.string().regex(/^\d{5}-?\d{7}-?\d$/));
const nullableText = (max) => z.preprocess(trim, z.union([z.string().max(max), z.literal("")]).transform((value) => value || null));
const status = z.enum(["pending", "active", "rejected", "blocked", "inactive"]);
const vendorParamsSchema = z.object({ params: z.object({ vendorId: id }) });
const vendorListSchema = z.object({ query: z.object({ page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20), search: z.preprocess(trim, z.string().max(190).optional()), status: status.optional(), city_id: id.optional() }) });
const commonCreate = {
  vendor_name: name, owner_name: personName, mobile, alternate_mobile: mobile.optional(), email,
  password, cnic, ntn: nullableText(50).optional(), address: z.preprocess(trim, z.string().min(5).max(500)),
  city_id: id, logo_url: nullableText(2048).pipe(z.union([z.url(), z.null()])).optional(),
  commission_percentage: z.coerce.number().min(0).max(100).default(0),
  minimum_wallet_balance: z.coerce.number().min(0).max(100000000).default(0), status: status.default("pending")
};
const createVendorSchema = z.object({ body: z.object(commonCreate) });
const updateVendorSchema = z.object({ params: z.object({ vendorId: id }), body: z.object({
  vendor_name: name.optional(), owner_name: personName.optional(), mobile: mobile.optional(), alternate_mobile: mobile.optional(),
  email: email.optional(), cnic: cnic.optional(), ntn: nullableText(50).optional(), address: z.preprocess(trim, z.string().min(5).max(500)).optional(),
  city_id: id.optional(), logo_url: nullableText(2048).pipe(z.union([z.url(), z.null()])).optional(),
  commission_percentage: z.coerce.number().min(0).max(100).optional(), minimum_wallet_balance: z.coerce.number().min(0).max(100000000).optional(), status: status.optional()
}).refine((body) => Object.keys(body).length > 0, "At least one vendor field is required") });
const updateVendorProfileSchema = z.object({ body: z.object({
  vendor_name: name.optional(), owner_name: personName.optional(), alternate_mobile: mobile.optional(), email: email.optional(),
  address: z.preprocess(trim, z.string().min(5).max(500)).optional(), city_id: id.optional(),
  logo_url: nullableText(2048).pipe(z.union([z.url(), z.null()])).optional()
}).refine((body) => Object.keys(body).length > 0, "At least one profile field is required") });
const updateVendorStatusSchema = z.object({ params: z.object({ vendorId: id }), body: z.object({ status }) });
const resetVendorPasswordSchema = z.object({
  params: z.object({ vendorId: id }),
  body: z.object({ password, confirm_password: z.string() })
}).superRefine((data, context) => {
  if (data.body.password !== data.body.confirm_password) {
    context.addIssue({ code: "custom", path: ["body", "confirm_password"], message: "Password confirmation does not match" });
  }
});
module.exports = { vendorParamsSchema, vendorListSchema, createVendorSchema, updateVendorSchema, updateVendorProfileSchema, updateVendorStatusSchema, resetVendorPasswordSchema };
