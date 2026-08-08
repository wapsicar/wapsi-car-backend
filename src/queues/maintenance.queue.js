"use strict";
const { createQueue } = require("./connection");
const MAINTENANCE_QUEUE_NAME = "maintenance";
const MAINTENANCE_JOBS = Object.freeze({ OTP_CLEANUP: "otp-cleanup", REFRESH_TOKEN_CLEANUP: "refresh-token-cleanup" });
const maintenanceQueue = createQueue(MAINTENANCE_QUEUE_NAME, { defaultJobOptions: { attempts: 3, backoff: { type: "exponential", delay: 5000 }, removeOnComplete: { age: 86400, count: 100 }, removeOnFail: { age: 604800, count: 500 } } });
const normalizeInterval = (value, fallback) => { const interval = Number(value ?? fallback); if (!Number.isSafeInteger(interval) || interval < 60000 || interval > 7 * 24 * 60 * 60 * 1000) throw new RangeError("Maintenance interval must be between one minute and seven days"); return interval; };
const registerMaintenanceSchedules = async ({ otpCleanupIntervalMs = process.env.OTP_CLEANUP_INTERVAL_MS, refreshTokenCleanupIntervalMs = process.env.REFRESH_TOKEN_CLEANUP_INTERVAL_MS } = {}) => {
  const schedules = [{ name: MAINTENANCE_JOBS.OTP_CLEANUP, every: normalizeInterval(otpCleanupIntervalMs, 60 * 60 * 1000) },
    { name: MAINTENANCE_JOBS.REFRESH_TOKEN_CLEANUP, every: normalizeInterval(refreshTokenCleanupIntervalMs, 6 * 60 * 60 * 1000) }];
  return Promise.all(schedules.map(({ name, every }) => maintenanceQueue.upsertJobScheduler(name, { every }, { name, data: {}, opts: { removeOnComplete: true } })));
};
module.exports = { MAINTENANCE_QUEUE_NAME, MAINTENANCE_JOBS, maintenanceQueue, normalizeInterval, registerMaintenanceSchedules };
