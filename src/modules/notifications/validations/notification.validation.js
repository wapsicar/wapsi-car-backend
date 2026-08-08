"use strict";
const { z } = require("zod"); const id = z.coerce.number().int().positive();
const listSchema = z.object({ query: z.object({ page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20), unread_only: z.preprocess((v) => v === "true" || v === "1" ? true : v === "false" || v === "0" ? false : v, z.boolean()).default(false) }) });
const paramsSchema = z.object({ params: z.object({ notificationId: id }) }); const tokenSchema = z.object({ body: z.object({ token: z.string().trim().min(20).max(4096).regex(/^\S+$/), platform: z.enum(["android", "ios", "web"]), device_id: z.string().trim().max(190).nullable().optional() }) });
const removeTokenSchema = z.object({ body: z.object({ token: z.string().trim().min(20).max(4096).regex(/^\S+$/) }) }); module.exports = { listSchema, paramsSchema, tokenSchema, removeTokenSchema };
