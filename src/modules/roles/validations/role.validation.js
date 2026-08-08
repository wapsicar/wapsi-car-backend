"use strict";
const { z } = require("zod");
const trim = (value) => typeof value === "string" ? value.trim() : value;
const id = z.coerce.number().int().positive();
const roleName = z.preprocess(trim, z.string().min(2).max(80).regex(/^[a-z][a-z0-9_]*$/));
const description = z.preprocess(trim, z.union([z.string().max(500), z.literal("")]).transform((value) => value || null));
const status = z.enum(["active", "inactive"]);
const roleParamsSchema = z.object({ params: z.object({ roleId: id }) });
const roleListSchema = z.object({ query: z.object({ page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20), search: z.preprocess(trim, z.string().max(100).optional()), status: status.optional() }) });
const createRoleSchema = z.object({ body: z.object({ role_name: roleName, description: description.optional(), status: status.default("active") }) });
const updateRoleSchema = z.object({ params: z.object({ roleId: id }), body: z.object({ role_name: roleName.optional(), description: description.optional(), status: status.optional() }).refine((body) => Object.keys(body).length > 0, "At least one role field is required") });
const action = z.boolean().default(false);
const replaceRolePermissionsSchema = z.object({ params: z.object({ roleId: id }), body: z.object({ permissions: z.array(z.object({
  permission_id: id, can_view: action, can_create: action, can_edit: action, can_delete: action, can_approve: action
}).strict()).max(500) }) });
module.exports = { roleParamsSchema, roleListSchema, createRoleSchema, updateRoleSchema, replaceRolePermissionsSchema };
