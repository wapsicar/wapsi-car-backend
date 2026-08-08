"use strict";
const database = require("../config/database");
const { createWorker } = require("../queues/connection");
const { ACTIVITY_LOG_QUEUE, ACTIVITY_LOG_JOB } = require("../queues/activityLog.queue");
const processActivityLog = async (job) => {
  if (job.name !== ACTIVITY_LOG_JOB) throw new Error(`Unsupported activity log job: ${job.name}`);
  const data = job.data;
  const moduleName = data.endpoint.split("/").filter(Boolean).slice(-2, -1)[0] || "api";
  const auditData = { method: data.method, endpoint: data.endpoint, status_code: data.statusCode, request_id: data.requestId, ...(data.metadata || {}) };
  const [result] = await database.getPool().execute(`INSERT INTO activity_logs
    (actor_type, actor_id, module_name, action_name, new_values_json, ip_address, user_agent, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
  [data.actorType || "system", data.actorId, moduleName, data.action, JSON.stringify(auditData), data.ipAddress, data.userAgent]);
  return { id: result.insertId || null };
};
const createActivityLogWorker = () => createWorker(ACTIVITY_LOG_QUEUE, processActivityLog, { concurrency: Number(process.env.ACTIVITY_LOG_CONCURRENCY || 5) });
module.exports = { processActivityLog, createActivityLogWorker };
