"use strict";
const { z } = require("zod");
const id = z.coerce.number().int().positive();
const uniqueIds = (field) => z.array(id).max(500).refine((ids) => new Set(ids).size === ids.length, `${field} must not contain duplicates`);
const vendorMasterParamsSchema = z.object({ params: z.object({ vendorId: id }) });
const replaceVendorServicesSchema = z.object({ body: z.object({ service_ids: uniqueIds("Service IDs") }) });
const replaceVendorCitiesSchema = z.object({ body: z.object({ city_ids: uniqueIds("City IDs") }) });
const replaceVendorVehicleTypesSchema = z.object({ body: z.object({ vehicle_type_ids: uniqueIds("Vehicle type IDs") }) });
module.exports = { vendorMasterParamsSchema, replaceVendorServicesSchema, replaceVendorCitiesSchema, replaceVendorVehicleTypesSchema };
