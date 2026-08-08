"use strict";
const logger = require("../config/logger");
const { enqueueActivityLog } = require("../queues/activityLog.queue");

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const activityLogMiddleware = (req, res, next) => {
  if (process.env.NODE_ENV === "test" && req.app) return next();
  if (!MUTATING_METHODS.has(req.method)) return next();
  const startedAt = Date.now();
  res.once("finish", () => {
    const auth = req.auth || req.user || null;
    enqueueActivityLog({
      actorType: auth?.accountType || null,
      actorId: auth?.id || null,
      action: `${req.method} ${req.route?.path || req.path}`.slice(0, 255),
      method: req.method,
      endpoint: req.originalUrl.split("?")[0].slice(0, 500),
      statusCode: res.statusCode,
      ipAddress: req.ip || req.socket?.remoteAddress || null,
      userAgent: req.get("user-agent")?.slice(0, 1000) || null,
      requestId: req.requestId || req.id || null,
      metadata: { duration_ms: Date.now() - startedAt }
    }).catch((error) => logger.error({ error: error.message, requestId: req.requestId }, "Failed to enqueue activity log"));
  });
  return next();
};
module.exports = activityLogMiddleware;
