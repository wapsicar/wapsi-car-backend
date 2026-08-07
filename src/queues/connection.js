const {
  Queue,
  Worker,
  QueueEvents
} = require("bullmq");

const redisConnection = require(
  "../config/redis"
);

/*
|--------------------------------------------------------------------------
| Queue Prefix
|--------------------------------------------------------------------------
| BullMQ ke liye prefix yahan use hota hai.
| ioredis connection ke andar keyPrefix use nahi karna.
|--------------------------------------------------------------------------
*/

const QUEUE_PREFIX =
  process.env.BULLMQ_PREFIX ||
  "wapsicar";

/*
|--------------------------------------------------------------------------
| Queue Registry
|--------------------------------------------------------------------------
*/

const queues = new Map();
const workers = new Map();
const queueEventsRegistry =
  new Map();

/*
|--------------------------------------------------------------------------
| Create Queue
|--------------------------------------------------------------------------
*/

const createQueue = (
  queueName,
  options = {}
) => {
  if (queues.has(queueName)) {
    return queues.get(queueName);
  }

  const queue = new Queue(
    queueName,
    {
      connection:
        redisConnection,

      prefix:
        QUEUE_PREFIX,

      defaultJobOptions: {
        removeOnComplete: {
          age: 3600,
          count: 1000
        },

        removeOnFail: {
          age: 86400,
          count: 5000
        },

        attempts: 3,

        backoff: {
          type: "exponential",
          delay: 2000
        },

        ...options.defaultJobOptions
      },

      ...options
    }
  );

  queues.set(
    queueName,
    queue
  );

  return queue;
};

/*
|--------------------------------------------------------------------------
| Create Worker
|--------------------------------------------------------------------------
*/

const createWorker = (
  queueName,
  processor,
  options = {}
) => {
  if (workers.has(queueName)) {
    return workers.get(queueName);
  }

  const worker = new Worker(
    queueName,
    processor,
    {
      connection:
        redisConnection,

      prefix:
        QUEUE_PREFIX,

      concurrency:
        Number(
          options.concurrency ||
          process.env
            .BULLMQ_WORKER_CONCURRENCY ||
          5
        ),

      ...options
    }
  );

  workers.set(
    queueName,
    worker
  );

  return worker;
};

/*
|--------------------------------------------------------------------------
| Create Queue Events
|--------------------------------------------------------------------------
*/

const createQueueEvents = (
  queueName,
  options = {}
) => {
  if (
    queueEventsRegistry.has(
      queueName
    )
  ) {
    return queueEventsRegistry.get(
      queueName
    );
  }

  const queueEvents =
    new QueueEvents(
      queueName,
      {
        connection:
          redisConnection,

        prefix:
          QUEUE_PREFIX,

        ...options
      }
    );

  queueEventsRegistry.set(
    queueName,
    queueEvents
  );

  return queueEvents;
};

/*
|--------------------------------------------------------------------------
| Close Queue Resources
|--------------------------------------------------------------------------
*/

const closeQueues = async () => {
  const resources = [
    ...queues.values(),
    ...workers.values(),
    ...queueEventsRegistry.values()
  ];

  await Promise.allSettled(
    resources.map(
      (resource) =>
        resource.close()
    )
  );

  queues.clear();
  workers.clear();
  queueEventsRegistry.clear();
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  createQueue,
  createWorker,
  createQueueEvents,
  closeQueues
};