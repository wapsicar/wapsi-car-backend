"use strict";
const { createWorker } = require("../queues/connection"); const { PUSH_NOTIFICATION_QUEUE, PUSH_NOTIFICATION_JOB } = require("../queues/pushNotification.queue"); const service = require("../modules/notifications/services/pushNotification.service");
const processPushNotification = (job) => { if (job.name !== PUSH_NOTIFICATION_JOB) throw new Error(`Unsupported push notification job: ${job.name}`); return service.send({ recipientType: job.data.recipient_type,
  recipientId: job.data.recipient_id, title: job.data.title, body: job.data.body, data: job.data.data, imageUrl: job.data.image_url }); };
const createPushNotificationWorker = () => createWorker(PUSH_NOTIFICATION_QUEUE, processPushNotification, { concurrency: Number(process.env.PUSH_NOTIFICATION_CONCURRENCY || 10) });
module.exports = { processPushNotification, createPushNotificationWorker };
