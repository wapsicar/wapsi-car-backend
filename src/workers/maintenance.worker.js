"use strict";
const { createWorker } = require("../queues/connection"); const { MAINTENANCE_QUEUE_NAME, MAINTENANCE_JOBS } = require("../queues/maintenance.queue");
const otpCleanup = require("../jobs/expireOtpCodes.job"); const tokenCleanup = require("../jobs/refreshTokenCleanup.job");
const processMaintenance = async (job) => { if (job.name === MAINTENANCE_JOBS.OTP_CLEANUP) return { deleted: await otpCleanup.run() };
  if (job.name === MAINTENANCE_JOBS.REFRESH_TOKEN_CLEANUP) return { deleted: await tokenCleanup.run() }; throw new Error(`Unsupported maintenance job: ${job.name}`); };
const createMaintenanceWorker = () => createWorker(MAINTENANCE_QUEUE_NAME, processMaintenance, { concurrency: 1 });
module.exports = { processMaintenance, createMaintenanceWorker };
