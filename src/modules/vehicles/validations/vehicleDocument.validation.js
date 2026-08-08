"use strict";
const { z } = require("zod");
const trim = (value) => typeof value === "string" ? value.trim() : value;
const id = z.coerce.number().int().positive();
const documentType = z.enum(["registration_book", "route_permit", "fitness_certificate", "insurance"]);
const optionalText = z.preprocess(trim, z.union([z.string().max(120), z.literal("")]).transform((value) => value || null)).optional();
const futureOrToday = z.iso.date().refine((value) => new Date(`${value}T23:59:59Z`) >= new Date(), "Expiry date cannot be in the past");
const documentParamsSchema = z.object({ params: z.object({ vehicleId: id, documentId: id }) });
const createDocumentSchema = z.object({ params: z.object({ vehicleId: id }), body: z.object({
  document_type: documentType, document_number: optionalText, file_url: z.url().max(2048), expiry_date: futureOrToday.nullable().optional()
}) });
const updateDocumentSchema = z.object({ params: z.object({ vehicleId: id, documentId: id }), body: z.object({
  document_type: documentType.optional(), document_number: optionalText, file_url: z.url().max(2048).optional(), expiry_date: futureOrToday.nullable().optional()
}).refine((body) => Object.keys(body).length > 0, "At least one document field is required") });
const verifyDocumentSchema = z.object({ params: z.object({ vehicleId: id, documentId: id }), body: z.object({ verification_status: z.enum(["verified", "rejected"]) }) });
module.exports = { documentParamsSchema, createDocumentSchema, updateDocumentSchema, verifyDocumentSchema };
