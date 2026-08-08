"use strict";
const logger = require("../config/logger"); const { closeQueues, startQueueEvents } = require("../queues/connection");
const { createBookingExpiryWorker } = require("./bookingExpiry.worker"); const { createCounterOfferExpiryWorker } = require("./counterOfferExpiry.worker");
const { createMaintenanceWorker } = require("./maintenance.worker"); const { registerMaintenanceSchedules } = require("../queues/maintenance.queue");
const { createPushNotificationWorker } = require("./pushNotification.worker");
const { createBookingNotificationWorker } = require("./bookingNotification.worker");
const { createActivityLogWorker } = require("./activityLog.worker");
const { createDailyStatisticsWorker } = require("./dailyStatistics.worker"); const { registerDailyStatisticsSchedules } = require("../queues/dailyStatistics.queue");
const { createReportGenerationWorker } = require("./reportGeneration.worker");
const startWorkers = async () => { const workers = [createBookingExpiryWorker(), createCounterOfferExpiryWorker(), createMaintenanceWorker(), createPushNotificationWorker(), createBookingNotificationWorker(), createActivityLogWorker(), createDailyStatisticsWorker(), createReportGenerationWorker()]; await Promise.all([registerMaintenanceSchedules(), registerDailyStatisticsSchedules()]); await startQueueEvents(); logger.info({ workerCount: workers.length }, "Background workers started"); return workers; };
const shutdown = async (signal = "shutdown") => { logger.info({ signal }, "Stopping background workers"); await closeQueues(); };
if (require.main === module) { startWorkers().catch((error) => { logger.fatal({ error: error.message, stack: error.stack }, "Worker startup failed"); process.exitCode = 1; });
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => shutdown(signal).finally(() => { process.exitCode = 0; })); }
module.exports = { startWorkers, shutdown };
