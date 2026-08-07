const Redis = require("ioredis");

const environment = require("./environment");
const logger = require("./logger");

/*
|--------------------------------------------------------------------------
| Redis Instances
|--------------------------------------------------------------------------
*/

let redisClient = null;
let redisSubscriber = null;
let redisPublisher = null;

let isConnecting = false;

/*
|--------------------------------------------------------------------------
| Redis Configuration
|--------------------------------------------------------------------------
*/

const getRedisOptions = () => {
  const redisConfig =
    environment.redis || {};

  return {
    host:
      redisConfig.host ||
      process.env.REDIS_HOST ||
      "127.0.0.1",

    port: Number(
      redisConfig.port ||
      process.env.REDIS_PORT ||
      6379
    ),

    password:
      redisConfig.password ||
      process.env.REDIS_PASSWORD ||
      undefined,

    db: Number(
      redisConfig.db ??
      process.env.REDIS_DB ??
      0
    ),

    keyPrefix:
      redisConfig.keyPrefix ||
      process.env.REDIS_KEY_PREFIX ||
      "wapsicar:",

    /*
    |--------------------------------------------------------------------------
    | Connection Behaviour
    |--------------------------------------------------------------------------
    */

    lazyConnect: true,

    enableReadyCheck: true,

    maxRetriesPerRequest: 3,

    connectTimeout: Number(
      process.env.REDIS_CONNECT_TIMEOUT ||
      10000
    ),

    commandTimeout: Number(
      process.env.REDIS_COMMAND_TIMEOUT ||
      10000
    ),

    keepAlive: Number(
      process.env.REDIS_KEEP_ALIVE ||
      10000
    ),

    /*
    |--------------------------------------------------------------------------
    | Retry Strategy
    |--------------------------------------------------------------------------
    */

    retryStrategy: (attempt) => {
      const delay = Math.min(
        attempt * 200,
        5000
      );

      logger.warn(
        {
          attempt,
          retryDelayMs: delay
        },
        "Redis connection retry scheduled"
      );

      return delay;
    },

    reconnectOnError: (error) => {
      const message =
        error?.message || "";

      const reconnectableErrors = [
        "READONLY",
        "ECONNRESET",
        "ETIMEDOUT",
        "Connection is closed"
      ];

      const shouldReconnect =
        reconnectableErrors.some(
          (keyword) =>
            message.includes(keyword)
        );

      if (shouldReconnect) {
        logger.warn(
          {
            error: message
          },
          "Redis reconnect requested because of connection error"
        );
      }

      return shouldReconnect;
    }
  };
};

/*
|--------------------------------------------------------------------------
| Attach Redis Events
|--------------------------------------------------------------------------
*/

const attachRedisEvents = (
  client,
  clientName
) => {
  client.on("connect", () => {
    logger.info(
      {
        client: clientName
      },
      "Redis client connected"
    );
  });

  client.on("ready", () => {
    logger.info(
      {
        client: clientName
      },
      "Redis client is ready"
    );
  });

  client.on("error", (error) => {
    logger.error(
      {
        client: clientName,
        error: error.message,
        stack: error.stack
      },
      "Redis client error"
    );
  });

  client.on("close", () => {
    logger.warn(
      {
        client: clientName
      },
      "Redis client connection closed"
    );
  });

  client.on("reconnecting", (delay) => {
    logger.warn(
      {
        client: clientName,
        retryDelayMs: delay
      },
      "Redis client reconnecting"
    );
  });

  client.on("end", () => {
    logger.info(
      {
        client: clientName
      },
      "Redis client connection ended"
    );
  });
};

/*
|--------------------------------------------------------------------------
| Create Redis Client
|--------------------------------------------------------------------------
*/

const createRedisClient = (
  clientName = "main"
) => {
  const client = new Redis(
    getRedisOptions()
  );

  attachRedisEvents(
    client,
    clientName
  );

  return client;
};

/*
|--------------------------------------------------------------------------
| Get Main Redis Client
|--------------------------------------------------------------------------
*/

const getRedisClient = () => {
  if (!redisClient) {
    redisClient =
      createRedisClient("main");
  }

  return redisClient;
};

/*
|--------------------------------------------------------------------------
| Get Redis Publisher
|--------------------------------------------------------------------------
*/

const getRedisPublisher = () => {
  if (!redisPublisher) {
    redisPublisher =
      createRedisClient("publisher");
  }

  return redisPublisher;
};

/*
|--------------------------------------------------------------------------
| Get Redis Subscriber
|--------------------------------------------------------------------------
| Subscriber client normal GET/SET commands ke liye use nahi hoga.
|--------------------------------------------------------------------------
*/

const getRedisSubscriber = () => {
  if (!redisSubscriber) {
    redisSubscriber =
      createRedisClient("subscriber");
  }

  return redisSubscriber;
};

/*
|--------------------------------------------------------------------------
| Connect Redis Client Safely
|--------------------------------------------------------------------------
*/

const connectClient = async (
  client,
  clientName
) => {
  if (!client) {
    return;
  }

  if (
    client.status === "ready" ||
    client.status === "connecting" ||
    client.status === "connect"
  ) {
    return;
  }

  await client.connect();

  logger.info(
    {
      client: clientName
    },
    "Redis client connection initialized"
  );
};

/*
|--------------------------------------------------------------------------
| Connect Redis
|--------------------------------------------------------------------------
*/

const connectRedis = async () => {
  if (isConnecting) {
    return getRedisClient();
  }

  isConnecting = true;

  try {
    const client =
      getRedisClient();

    await connectClient(
      client,
      "main"
    );

    const pong =
      await client.ping();

    logger.info(
      {
        response: pong,
        host:
          environment.redis?.host ||
          process.env.REDIS_HOST ||
          "127.0.0.1",
        port: Number(
          environment.redis?.port ||
          process.env.REDIS_PORT ||
          6379
        ),
        database: Number(
          environment.redis?.db ??
          process.env.REDIS_DB ??
          0
        )
      },
      "Redis connection tested successfully"
    );

    return client;
  } catch (error) {
    logger.error(
      {
        error: error.message,
        stack: error.stack
      },
      "Redis connection failed"
    );

    throw error;
  } finally {
    isConnecting = false;
  }
};

/*
|--------------------------------------------------------------------------
| Test Redis Connection
|--------------------------------------------------------------------------
*/

const testRedisConnection =
  async () => {
    const client =
      await connectRedis();

    const pong =
      await client.ping();

    if (pong !== "PONG") {
      throw new Error(
        "Redis did not return PONG"
      );
    }

    console.log(
      "======================================"
    );
    console.log(
      "✅ Redis Connected Successfully"
    );
    console.log(
      `Host     : ${
        environment.redis?.host ||
        process.env.REDIS_HOST ||
        "127.0.0.1"
      }`
    );
    console.log(
      `Port     : ${
        environment.redis?.port ||
        process.env.REDIS_PORT ||
        6379
      }`
    );
    console.log(
      `Database : ${
        environment.redis?.db ??
        process.env.REDIS_DB ??
        0
      }`
    );
    console.log(
      "======================================"
    );

    return true;
  };

/*
|--------------------------------------------------------------------------
| Ensure Client Connection
|--------------------------------------------------------------------------
*/

const ensureConnected = async (
  client
) => {
  if (
    client.status !== "ready"
  ) {
    await connectClient(
      client,
      "redis"
    );
  }

  return client;
};

/*
|--------------------------------------------------------------------------
| Basic Cache Helpers
|--------------------------------------------------------------------------
*/

const setCache = async (
  key,
  value,
  ttlSeconds = null
) => {
  const client =
    await ensureConnected(
      getRedisClient()
    );

  const serializedValue =
    JSON.stringify(value);

  if (
    Number.isInteger(
      Number(ttlSeconds)
    ) &&
    Number(ttlSeconds) > 0
  ) {
    await client.set(
      key,
      serializedValue,
      "EX",
      Number(ttlSeconds)
    );

    return true;
  }

  await client.set(
    key,
    serializedValue
  );

  return true;
};

const getCache = async (key) => {
  const client =
    await ensureConnected(
      getRedisClient()
    );

  const value =
    await client.get(key);

  if (value === null) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch (error) {
    return value;
  }
};

const deleteCache = async (
  ...keys
) => {
  const normalizedKeys =
    keys
      .flat()
      .filter(Boolean);

  if (
    normalizedKeys.length === 0
  ) {
    return 0;
  }

  const client =
    await ensureConnected(
      getRedisClient()
    );

  return client.del(
    ...normalizedKeys
  );
};

const cacheExists = async (
  key
) => {
  const client =
    await ensureConnected(
      getRedisClient()
    );

  const result =
    await client.exists(key);

  return result === 1;
};

const incrementCache = async (
  key,
  amount = 1
) => {
  const client =
    await ensureConnected(
      getRedisClient()
    );

  return client.incrby(
    key,
    Number(amount)
  );
};

const setExpiry = async (
  key,
  ttlSeconds
) => {
  const client =
    await ensureConnected(
      getRedisClient()
    );

  return client.expire(
    key,
    Number(ttlSeconds)
  );
};

/*
|--------------------------------------------------------------------------
| Delete Cache by Pattern
|--------------------------------------------------------------------------
| SCAN use hota hai, KEYS command nahi, taake production Redis block na ho.
|--------------------------------------------------------------------------
*/

const deleteCacheByPattern =
  async (pattern) => {
    const client =
      await ensureConnected(
        getRedisClient()
      );

    let cursor = "0";
    let deletedCount = 0;

    do {
      const [
        nextCursor,
        keys
      ] = await client.scan(
        cursor,
        "MATCH",
        pattern,
        "COUNT",
        100
      );

      cursor = nextCursor;

      if (keys.length > 0) {
        deletedCount +=
          await client.del(
            ...keys
          );
      }
    } while (cursor !== "0");

    return deletedCount;
  };

/*
|--------------------------------------------------------------------------
| Distributed Lock
|--------------------------------------------------------------------------
*/

const acquireLock = async (
  key,
  lockValue,
  ttlMilliseconds = 10000
) => {
  const client =
    await ensureConnected(
      getRedisClient()
    );

  const result =
    await client.set(
      key,
      lockValue,
      "PX",
      Number(ttlMilliseconds),
      "NX"
    );

  return result === "OK";
};

/*
|--------------------------------------------------------------------------
| Release Distributed Lock
|--------------------------------------------------------------------------
| Lock sirf tab delete hoga jab stored value same ho.
|--------------------------------------------------------------------------
*/

const releaseLockScript = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("DEL", KEYS[1])
  end

  return 0
`;

const releaseLock = async (
  key,
  lockValue
) => {
  const client =
    await ensureConnected(
      getRedisClient()
    );

  const result =
    await client.eval(
      releaseLockScript,
      1,
      key,
      lockValue
    );

  return result === 1;
};

/*
|--------------------------------------------------------------------------
| Close Redis Connections
|--------------------------------------------------------------------------
*/

const closeRedis = async () => {
  const clients = [
    {
      name: "main",
      client: redisClient
    },
    {
      name: "publisher",
      client: redisPublisher
    },
    {
      name: "subscriber",
      client: redisSubscriber
    }
  ];

  for (const {
    name,
    client
  } of clients) {
    if (!client) {
      continue;
    }

    try {
      if (
        client.status !== "end"
      ) {
        await client.quit();
      }

      logger.info(
        {
          client: name
        },
        "Redis client closed successfully"
      );
    } catch (error) {
      logger.error(
        {
          client: name,
          error: error.message,
          stack: error.stack
        },
        "Redis client graceful close failed"
      );

      client.disconnect();
    }
  }

  redisClient = null;
  redisPublisher = null;
  redisSubscriber = null;
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  getRedisClient,
  getRedisPublisher,
  getRedisSubscriber,

  connectRedis,
  testRedisConnection,
  closeRedis,

  setCache,
  getCache,
  deleteCache,
  deleteCacheByPattern,
  cacheExists,
  incrementCache,
  setExpiry,

  acquireLock,
  releaseLock
};