"use strict";
const service = require("../services/setting.service"); const ApiResponse = require("../../../utils/apiResponse"); const asyncHandler = require("../../../utils/asyncHandler");
const map = (b) => ({ key: b.setting_key, value: b.setting_value, type: b.setting_type, description: b.description, isPublic: b.is_public });
const list = asyncHandler(async (req, res) => ApiResponse.success(res, { settings: await service.listAll() }, "Settings fetched successfully"));
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { setting: await service.get(req.params.settingKey) }, "Setting fetched successfully"));
const create = asyncHandler(async (req, res) => ApiResponse.created(res, { setting: await service.create(map(req.body)) }, "Setting created successfully"));
const update = asyncHandler(async (req, res) => ApiResponse.success(res, { setting: await service.update(req.params.settingKey, map(req.body)) }, "Setting updated successfully"));
const remove = asyncHandler(async (req, res) => { await service.remove(req.params.settingKey); return ApiResponse.noContent(res); }); module.exports = { list, get, create, update, remove };
