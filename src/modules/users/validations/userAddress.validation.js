"use strict";
const { z } = require("zod");
const trim = (value) => typeof value === "string" ? value.trim() : value;
const id = z.coerce.number().int().positive();
const label = z.preprocess(trim, z.string().min(1).max(50));
const address = z.preprocess(trim, z.string().min(5).max(500));
const cityId = z.union([id, z.null()]);
const latitude = z.coerce.number().min(-90).max(90);
const longitude = z.coerce.number().min(-180).max(180);
const addressParamsSchema = z.object({ params: z.object({ addressId: id }) });
const createAddressSchema = z.object({ body: z.object({
  address_label: label, address, city_id: cityId.optional(), latitude, longitude, is_default: z.boolean().default(false)
}) });
const updateAddressSchema = z.object({ params: z.object({ addressId: id }), body: z.object({
  address_label: label.optional(), address: address.optional(), city_id: cityId.optional(), latitude: latitude.optional(), longitude: longitude.optional(), is_default: z.literal(true).optional()
}).refine((body) => Object.keys(body).length > 0, "At least one address field is required") });
module.exports = { addressParamsSchema, createAddressSchema, updateAddressSchema };
