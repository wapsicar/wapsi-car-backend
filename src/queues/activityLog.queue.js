"use strict";
const { createQueue } = require("./connection");
const ACTIVITY_LOG_QUEUE = "activity-log";
const ACTIVITY_LOG_JOB = "persist-activity-log";
const activityLogQueue = createQueue(ACTIVITY_LOG_QUEUE, { defaultJobOptions: { attempts: 5, removeOnComplete: { age: 3600, count: 5000 }, removeOnFail: { age: 604800, count: 10000 } } });
const enqueueActivityLog = (payload) => activityLogQueue.add(ACTIVITY_LOG_JOB, payload, { jobId: payload.requestId ? `activity-${payload.requestId}` : undefined });
module.exports = { ACTIVITY_LOG_QUEUE, ACTIVITY_LOG_JOB, activityLogQueue, enqueueActivityLog };
