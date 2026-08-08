const http = require("http");

const app = require("./src/app");
const environment = require("./src/config/environment");
const logger = require("./src/config/logger");

const {
  testConnection,
  closePool
} = require("./src/config/database");
const {
  connectRedis,
  closeRedis
} = require("./src/config/redis");
const {
  startQueueEvents,
  closeQueues
} = require("./src/queues/connection");

const initializeSocket = require("./src/sockets");

const {
  closeSocket
} = require("./src/sockets");

/*
|--------------------------------------------------------------------------
| HTTP Server
|--------------------------------------------------------------------------
*/

const server = http.createServer(app);

/*
|--------------------------------------------------------------------------
| Initialize Socket.IO
|--------------------------------------------------------------------------
*/

const io = initializeSocket(server);

/*
|--------------------------------------------------------------------------
| Make Socket.IO Available Inside Express
|--------------------------------------------------------------------------
*/

app.set("io", io);

let isShuttingDown = false;

/*
|--------------------------------------------------------------------------
| Start Server
|--------------------------------------------------------------------------
*/

const startServer = async () => {
  try {
    /*
    |--------------------------------------------------------------------------
    | Test Database Connection
    |--------------------------------------------------------------------------
    */

    await testConnection();

    await connectRedis();
    await startQueueEvents();

    /*
    |--------------------------------------------------------------------------
    | Start HTTP and Socket.IO Server
    |--------------------------------------------------------------------------
    */

    server.listen(
      environment.app.port,
      "0.0.0.0",
      () => {
        logger.info(
          {
            app: environment.app.name,
            environment:
              environment.app.nodeEnv,
            port:
              environment.app.port,
            apiPrefix:
              environment.app.apiPrefix,
            socketEnabled: true
          },
          "Wapsi Car backend server started successfully"
        );

        console.log("");
        console.log(
          "=============================================="
        );
        console.log(
          "🚀 Wapsi Car Backend Started Successfully"
        );
        console.log(
          `🌐 Server: http://localhost:${environment.app.port}`
        );
        console.log(
          `🔗 API: http://localhost:${environment.app.port}${environment.app.apiPrefix}`
        );
        console.log(
          `❤️ Health: http://localhost:${environment.app.port}${environment.app.apiPrefix}/health`
        );
        console.log(
          `🔌 Socket.IO: http://localhost:${environment.app.port}`
        );
        console.log(
          `🗄️ Database: ${environment.database.name}`
        );
        console.log(
          "=============================================="
        );
        console.log("");
      }
    );

    /*
    |--------------------------------------------------------------------------
    | HTTP Server Runtime Error
    |--------------------------------------------------------------------------
    */

    server.on("error", (error) => {
      logger.error(
        {
          error: error.message,
          stack: error.stack,
          code: error.code || null
        },
        "HTTP server runtime error"
      );
    });
  } catch (error) {
    logger.fatal(
      {
        error: error.message,
        stack: error.stack
      },
      "Backend startup failed"
    );

    console.error("");
    console.error(
      "❌ Backend could not start."
    );
    console.error(error.message);
    console.error("");

    try {
      await closeSocket();
    } catch (socketError) {
      logger.error(
        {
          error: socketError.message,
          stack: socketError.stack
        },
        "Socket.IO cleanup failed after startup error"
      );
    }

    try {
      await closeQueues();
      await closeRedis();
    } catch (queueError) {
      logger.error(
        {
          error: queueError.message,
          stack: queueError.stack
        },
        "Queue or Redis cleanup failed after startup error"
      );
    }

    try {
      await closePool();
    } catch (databaseError) {
      logger.error(
        {
          error: databaseError.message,
          stack: databaseError.stack
        },
        "Database cleanup failed after startup error"
      );
    }

    process.exit(1);
  }
};

/*
|--------------------------------------------------------------------------
| Close HTTP Server
|--------------------------------------------------------------------------
*/

const closeHttpServer = async () => {
  if (!server.listening) {
    return;
  }

  await new Promise(
    (resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    }
  );
};

/*
|--------------------------------------------------------------------------
| Graceful Shutdown
|--------------------------------------------------------------------------
*/

const gracefulShutdown = async (
  signal
) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  logger.info(
    {
      signal
    },
    "Graceful shutdown started"
  );

  const forceShutdownTimer =
    setTimeout(() => {
      logger.fatal(
        {
          signal
        },
        "Forced shutdown because graceful shutdown timed out"
      );

      process.exit(1);
    }, 10000);

  forceShutdownTimer.unref();

  try {
    /*
    |--------------------------------------------------------------------------
    | Stop Accepting New Socket Connections
    |--------------------------------------------------------------------------
    */

    await closeSocket();

    /*
    |--------------------------------------------------------------------------
    | Stop Accepting New HTTP Requests
    |--------------------------------------------------------------------------
    */

    await closeHttpServer();

    /*
    |--------------------------------------------------------------------------
    | Close Queue, Redis and Database Resources
    |--------------------------------------------------------------------------
    */

    await closeQueues();
    await closeRedis();
    await closePool();

    clearTimeout(
      forceShutdownTimer
    );

    logger.info(
      {
        signal
      },
      "HTTP, Socket.IO, queue, Redis and database resources closed successfully"
    );

    process.exit(0);
  } catch (error) {
    clearTimeout(
      forceShutdownTimer
    );

    logger.error(
      {
        signal,
        error: error.message,
        stack: error.stack
      },
      "Error occurred during graceful shutdown"
    );

    process.exit(1);
  }
};

/*
|--------------------------------------------------------------------------
| Process Signals
|--------------------------------------------------------------------------
*/

process.on(
  "SIGINT",
  () => {
    gracefulShutdown(
      "SIGINT"
    );
  }
);

process.on(
  "SIGTERM",
  () => {
    gracefulShutdown(
      "SIGTERM"
    );
  }
);

/*
|--------------------------------------------------------------------------
| Unexpected Errors
|--------------------------------------------------------------------------
*/

process.on(
  "unhandledRejection",
  (reason) => {
    logger.error(
      {
        reason:
          reason instanceof Error
            ? {
                message:
                  reason.message,
                stack:
                  reason.stack
              }
            : reason
      },
      "Unhandled promise rejection"
    );

    gracefulShutdown(
      "UNHANDLED_REJECTION"
    );
  }
);

process.on(
  "uncaughtException",
  (error) => {
    logger.fatal(
      {
        error:
          error.message,
        stack:
          error.stack
      },
      "Uncaught exception"
    );

    gracefulShutdown(
      "UNCAUGHT_EXCEPTION"
    );
  }
);

/*
|--------------------------------------------------------------------------
| Start Application
|--------------------------------------------------------------------------
*/

startServer();
