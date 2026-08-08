"use strict";
const service = require("../services/commissionRule.service"); const ApiResponse = require("../../../utils/apiResponse"); const asyncHandler = require("../../../utils/asyncHandler");
const list = asyncHandler(async (req, res) => { const result = await service.list(req.query); return ApiResponse.paginated(res, result.rules, result.pagination, "Commission rules fetched successfully"); });
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { commission_rule: await service.get(req.params.ruleId) }, "Commission rule fetched successfully"));
const create = asyncHandler(async (req, res) => ApiResponse.created(res, { commission_rule: await service.create(req.body) }, "Commission rule created successfully"));
const update = asyncHandler(async (req, res) => ApiResponse.success(res, { commission_rule: await service.update(req.params.ruleId, req.body) }, "Commission rule updated successfully"));
const remove = asyncHandler(async (req, res) => { await service.remove(req.params.ruleId); return ApiResponse.noContent(res); }); module.exports = { list, get, create, update, remove };
