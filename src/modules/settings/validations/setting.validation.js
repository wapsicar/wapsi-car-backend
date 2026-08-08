"use strict";
const { z } = require("zod");
const key = z.string().trim().min(2).max(100).regex(/^[a-z][a-z0-9_.-]*$/);
const type = z.enum(["string", "number", "boolean", "json"]);
const paramsSchema = z.object({ params: z.object({ settingKey: key }) });
const body = z.object({ setting_key: key, setting_value: z.unknown(), setting_type: type.default("string"), description: z.string().trim().max(500).nullable().optional(), is_public: z.boolean().default(false) });
const createSchema = z.object({ body }).superRefine((data, context) => {
  const value = data.body.setting_value; const expected = data.body.setting_type;
  if ((expected === "number" && (typeof value !== "number" || !Number.isFinite(value))) || (expected === "boolean" && typeof value !== "boolean") || (expected === "json" && (value === null || typeof value !== "object"))) {
    context.addIssue({ code: "custom", path: ["body", "setting_value"], message: `Value must match ${expected} type` });
  }
});
const updateSchema = z.object({ params: z.object({ settingKey: key }), body: body.omit({ setting_key: true }) });
module.exports = { paramsSchema, createSchema, updateSchema };
