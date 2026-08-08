"use strict";
const service = require("../services/setting.service"); const ApiResponse = require("../../../utils/apiResponse"); const asyncHandler = require("../../../utils/asyncHandler");
const list = asyncHandler(async (req, res) => ApiResponse.success(res, { settings: await service.listPublic() }, "Public settings fetched successfully")); module.exports = { list };
