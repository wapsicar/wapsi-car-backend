"use strict";
const { createQueue } = require("./connection"); const PUSH_NOTIFICATION_QUEUE = "push-notification"; const PUSH_NOTIFICATION_JOB = "send-push-notification";
const pushNotificationQueue = createQueue(PUSH_NOTIFICATION_QUEUE, { defaultJobOptions: { attempts: 5, backoff: { type: "exponential", delay: 2000 }, removeOnComplete: { age: 3600, count: 2000 }, removeOnFail: { age: 604800, count: 5000 } } });
const enqueuePushNotification = ({ recipientType, recipientId, title, body, data = {}, imageUrl = null, deduplicationKey = null }) => pushNotificationQueue.add(PUSH_NOTIFICATION_JOB,
  { recipient_type: recipientType, recipient_id: recipientId, title, body, data, image_url: imageUrl }, { jobId: deduplicationKey ? `push-${deduplicationKey}` : undefined });
module.exports = { PUSH_NOTIFICATION_QUEUE, PUSH_NOTIFICATION_JOB, pushNotificationQueue, enqueuePushNotification };
