const {
  Queue,
  Worker,
  QueueEvents
} = require("bullmq");

const environment = require("../config/environment");
const logger = require("../config/logger");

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

const getBullMqConnectionOptions = () => ({
  host: environment.redis.host,
  port: environment.redis.port,
  password:
    environment.redis.password ||
    undefined,
  db: environment.redis.db,
  lazyConnect: true,
  enableReadyCheck: true,
  maxRetriesPerRequest: null,
  connectTimeout: Number(
    process.env.REDIS_CONNECT_TIMEOUT ||
      10000
  ),
  keepAlive: Number(
    process.env.REDIS_KEEP_ALIVE ||
      10000
  ),
  retryStrategy(attempt) {
    return Math.min(
      attempt * 200,
      5000
    );
  }
});

const attachErrorLogging = (
  resource,
  resourceType,
  queueName
) => {
  resource.on("error", (error) => {
    logger.error(
      {
        queue: queueName,
        resourceType,
        error: error.message,
        stack: error.stack
      },
      "BullMQ resource error"
    );
  });

  return resource;
};

const createDeferredResource = (
  factory,
  { captureListeners = false } = {}
) => {
  let instance = null;
  const listeners = [];

  const initialize = () => {
    if (!instance) {
      instance = factory();

      for (const [method, event, listener] of listeners) {
        instance[method](event, listener);
      }
    }

    return instance;
  };

  const target = {};
  let proxy;

  proxy = new Proxy(target, {
    get(_target, property) {
      if (property === "then") {
        return undefined;
      }

      if (property === "running") {
        return instance?.running || false;
      }

      if (property === "close") {
        return async () => {
          if (instance) {
            await instance.close();
          }
        };
      }

      if (
        captureListeners &&
        ["on", "once"].includes(property)
      ) {
        return (event, listener) => {
          if (instance) {
            instance[property](event, listener);
          } else {
            listeners.push([property, event, listener]);
          }

          return proxy;
        };
      }

      if (captureListeners && property === "off") {
        return (event, listener) => {
          if (instance) {
            instance.off(event, listener);
          } else {
            const index = listeners.findIndex(
              ([, savedEvent, savedListener]) =>
                savedEvent === event &&
                savedListener === listener
            );

            if (index >= 0) {
              listeners.splice(index, 1);
            }
          }

          return proxy;
        };
      }

      return (...args) => {
        const resource = initialize();
        const member = resource[property];

        if (typeof member !== "function") {
          return member;
        }

        return member.apply(resource, args);
      };
    }
  });

  return proxy;
};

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

  const queue = createDeferredResource(() =>
    attachErrorLogging(
      new Queue(queueName, {
      connection:
        getBullMqConnectionOptions(),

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
      }),
      "queue",
      queueName
    )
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

  const worker = attachErrorLogging(
    new Worker(queueName, processor, {
      connection:
        getBullMqConnectionOptions(),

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
    }),
    "worker",
    queueName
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

  const queueEvents = createDeferredResource(
    () =>
      attachErrorLogging(
        new QueueEvents(queueName, {
          connection:
            getBullMqConnectionOptions(),

          prefix:
            QUEUE_PREFIX,

          ...options,

          autorun: false
        }),
        "queue-events",
        queueName
      ),
    { captureListeners: true }
  );

  queueEventsRegistry.set(
    queueName,
    queueEvents
  );

  return queueEvents;
};

const startQueueEvents = async () => {
  const resources = [
    ...queueEventsRegistry.values()
  ];

  await Promise.all(
    resources.map((resource) =>
      resource.waitUntilReady()
    )
  );

  for (const resource of resources) {
    if (resource.running) {
      continue;
    }

    resource.run().catch((error) => {
      logger.error(
        {
          error: error.message,
          stack: error.stack
        },
        "BullMQ queue event loop stopped"
      );
    });
  }

  return resources.length;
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
  getBullMqConnectionOptions,
  createQueue,
  createWorker,
  createQueueEvents,
  startQueueEvents,
  closeQueues
};
