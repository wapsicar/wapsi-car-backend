"use strict";
const { z } = require("zod");
const trim = (v) => typeof v === "string" ? v.trim() : v;
const id = z.coerce.number().int().positive();
const documentType = z.enum(["cnic_front", "cnic_back", "driving_licence_front", "driving_licence_back", "police_verification", "profile_photo"]);
const optionalText = z.preprocess(trim, z.union([z.string().max(120), z.literal("")]).transform((v) => v || null)).optional();
const futureDate = z.iso.date().refine((v) => new Date(`${v}T23:59:59Z`) >= new Date(), "Expiry date cannot be in the past");
const paramsSchema = z.object({ params: z.object({ driverId: id, documentId: id }) });
const createSchema = z.object({ params: z.object({ driverId: id }), body: z.object({ document_type: documentType, document_number: optionalText, file_url: z.url().max(2048), expiry_date: futureDate.nullable().optional() }) });
const updateSchema = z.object({ params: z.object({ driverId: id, documentId: id }), body: z.object({ document_type: documentType.optional(), document_number: optionalText,
  file_url: z.url().max(2048).optional(), expiry_date: futureDate.nullable().optional() }).refine((body) => Object.keys(body).length > 0, "At least one document field is required") });
const verifySchema = z.object({ params: z.object({ driverId: id, documentId: id }), body: z.object({ verification_status: z.enum(["verified", "rejected"]) }) });
module.exports = { paramsSchema, createSchema, updateSchema, verifySchema };
