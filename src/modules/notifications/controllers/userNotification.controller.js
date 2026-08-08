"use strict";
const service = require("../services/notification.service"); const ApiResponse = require("../../../utils/apiResponse"); const asyncHandler = require("../../../utils/asyncHandler");
const list = asyncHandler(async (req, res) => { const result = await service.list("user", req.auth.id, req.query); return ApiResponse.paginated(res, result.notifications, result.pagination, "Notifications fetched successfully"); });
const read = asyncHandler(async (req, res) => ApiResponse.success(res, { notification: await service.markRead("user", req.auth.id, req.params.notificationId) }, "Notification marked as read"));
const readAll = asyncHandler(async (req, res) => { const count = await service.markAllRead("user", req.auth.id); return ApiResponse.success(res, { updated: count }, "Notifications marked as read"); });
const remove = asyncHandler(async (req, res) => { await service.remove("user", req.auth.id, req.params.notificationId); return ApiResponse.noContent(res); }); module.exports = { list, read, readAll, remove };
