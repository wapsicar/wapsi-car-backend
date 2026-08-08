"use strict";
const service = require("../services/activityLog.service"); const ApiResponse = require("../../../utils/apiResponse"); const asyncHandler = require("../../../utils/asyncHandler");
const list = asyncHandler(async (req, res) => { const result = await service.list(req.query); return ApiResponse.paginated(res, result.activityLogs, result.pagination, "Activity logs fetched successfully"); });
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { activity_log: await service.get(req.params.activityLogId) }, "Activity log fetched successfully"));
module.exports = { list, get };
