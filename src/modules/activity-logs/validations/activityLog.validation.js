"use strict";
const { z } = require("zod"); const id = z.coerce.number().int().positive(); const optionalDate = z.iso.datetime({ offset: true }).optional();
const paramsSchema = z.object({ params: z.object({ activityLogId: id }) });
const listSchema = z.object({ query: z.object({ page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20), actor_type: z.enum(["admin", "vendor", "driver", "user"]).optional(), actor_id: id.optional(), method: z.enum(["POST", "PUT", "PATCH", "DELETE"]).optional(), status_code: z.coerce.number().int().min(100).max(599).optional(), from: optionalDate, to: optionalDate, search: z.string().trim().max(190).optional() }).refine(({ from, to }) => !from || !to || new Date(from) <= new Date(to), { message: "From date must be before to date", path: ["to"] }) });
module.exports = { paramsSchema, listSchema };
