"use strict";
const repository = require("../repositories/activityLog.repository"); const { buildPaginationMeta } = require("../../../utils/pagination"); const AppError = require("../../../utils/AppError");
const parse = (row) => { if (!row) return null; let metadata = row.metadata; if (typeof metadata === "string") { try { metadata = JSON.parse(metadata); } catch { metadata = null; } } return { ...row, metadata }; };
const list = async (filters) => { const result = await repository.findAll(filters); return { activityLogs: result.rows.map(parse), pagination: buildPaginationMeta(result) }; };
const get = async (id) => { const log = parse(await repository.findById(id)); if (!log) throw new AppError("Activity log not found", 404, "ACTIVITY_LOG_NOT_FOUND"); return log; };
module.exports = { list, get };
