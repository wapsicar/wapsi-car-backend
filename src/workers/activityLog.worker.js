"use strict";
const database = require("../config/database");
const { createWorker } = require("../queues/connection");
const { ACTIVITY_LOG_QUEUE, ACTIVITY_LOG_JOB } = require("../queues/activityLog.queue");
const processActivityLog = async (job) => {
  if (job.name !== ACTIVITY_LOG_JOB) throw new Error(`Unsupported activity log job: ${job.name}`);
  const data = job.data;
  const [result] = await database.getPool().execute(`INSERT INTO activity_logs
    (actor_type, actor_id, action, method, endpoint, status_code, ip_address, user_agent, request_id, metadata, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE id = id`,
  [data.actorType, data.actorId, data.action, data.method, data.endpoint, data.statusCode, data.ipAddress, data.userAgent, data.requestId, data.metadata ? JSON.stringify(data.metadata) : null]);
  return { id: result.insertId || null };
};
const createActivityLogWorker = () => createWorker(ACTIVITY_LOG_QUEUE, processActivityLog, { concurrency: Number(process.env.ACTIVITY_LOG_CONCURRENCY || 5) });
module.exports = { processActivityLog, createActivityLogWorker };
