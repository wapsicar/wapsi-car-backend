const { Server } = require("socket.io");

const logger = require("../config/logger");

const socketAuth = require("./socketAuth");
const socketRooms = require("./socketRooms");
const bookingSocket = require("./booking.socket");
const notificationSocket = require("./notification.socket");
const walletSocket = require("./wallet.socket");

/*
|--------------------------------------------------------------------------
| Socket.IO Instance
|--------------------------------------------------------------------------
*/

let ioInstance = null;

/*
|--------------------------------------------------------------------------
| Parse Allowed Origins
|--------------------------------------------------------------------------
| Example:
| SOCKET_CORS_ORIGIN=http://localhost:5173,http://localhost:5174
|
| Development mein variable missing ho to localhost origins allow hongi.
*/

const getAllowedOrigins = () => {
  const configuredOrigins =
    process.env.SOCKET_CORS_ORIGIN ||
    process.env.CORS_ORIGIN ||
    "";

  const origins = configuredOrigins
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length > 0) {
    return origins;
  }

  if (process.env.NODE_ENV === "production") {
    return [];
  }

  return [
    "http://localhost:3000",
    "http://localhost:4173",
    "http://localhost:5173",
    "http://localhost:5174",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:4173",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174"
  ];
};

/*
|--------------------------------------------------------------------------
| Socket Origin Validation
|--------------------------------------------------------------------------
*/

const createOriginValidator = () => {
  const allowedOrigins = getAllowedOrigins();

  return (origin, callback) => {
    /*
    |--------------------------------------------------------------------------
    | Native Android apps, Postman and server clients may not send Origin.
    |--------------------------------------------------------------------------
    */

    if (!origin) {
      return callback(null, true);
    }

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    logger.warn(
      {
        origin
      },
      "Socket connection rejected because origin is not allowed"
    );

    return callback(
      new Error("Socket origin is not allowed"),
      false
    );
  };
};

/*
|--------------------------------------------------------------------------
| Safe Socket Module Registration
|--------------------------------------------------------------------------
| Empty socket files ki wajah se backend crash nahi hoga.
| Jab respective file ka function complete hoga to automatically register hoga.
*/

const registerSocketModule = ({
  moduleName,
  handler,
  io,
  socket
}) => {
  if (typeof handler !== "function") {
    logger.debug(
      {
        module: moduleName,
        socketId: socket.id
      },
      "Socket module is not registered because its handler is unavailable"
    );

    return;
  }

  handler(io, socket);
};

/*
|--------------------------------------------------------------------------
| Initialize Socket.IO
|--------------------------------------------------------------------------
*/

const initializeSocket = (httpServer) => {
  if (!httpServer) {
    throw new Error(
      "HTTP server is required to initialize Socket.IO"
    );
  }

  if (ioInstance) {
    return ioInstance;
  }

  const io = new Server(httpServer, {
    cors: {
      origin: createOriginValidator(),
      methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS"
      ],
      allowedHeaders: [
        "Authorization",
        "Content-Type",
        "X-Device-Name",
        "X-Request-Id"
      ],
      credentials: true
    },

    /*
    |--------------------------------------------------------------------------
    | Connection Health
    |--------------------------------------------------------------------------
    */

    pingTimeout: Number(
      process.env.SOCKET_PING_TIMEOUT || 20000
    ),

    pingInterval: Number(
      process.env.SOCKET_PING_INTERVAL || 25000
    ),

    connectTimeout: Number(
      process.env.SOCKET_CONNECT_TIMEOUT || 45000
    ),

    /*
    |--------------------------------------------------------------------------
    | Transport Configuration
    |--------------------------------------------------------------------------
    */

    transports: [
      "websocket",
      "polling"
    ],

    allowUpgrades: true,

    /*
    |--------------------------------------------------------------------------
    | Request Limits
    |--------------------------------------------------------------------------
    */

    maxHttpBufferSize: Number(
      process.env.SOCKET_MAX_BUFFER_SIZE ||
        1024 * 1024
    ),

    /*
    |--------------------------------------------------------------------------
    | Connection State Recovery
    |--------------------------------------------------------------------------
    | Short disconnections ke baad rooms aur missed packets recover karne mein
    | help karta hai.
    */

    connectionStateRecovery: {
      maxDisconnectionDuration: Number(
        process.env
          .SOCKET_RECOVERY_DURATION_MS ||
          120000
      ),
      skipMiddlewares: false
    },

    serveClient: false
  });

  /*
  |--------------------------------------------------------------------------
  | Authentication Middleware
  |--------------------------------------------------------------------------
  */

  if (typeof socketAuth === "function") {
    io.use(socketAuth);
  } else {
    logger.warn(
      "Socket authentication middleware is currently unavailable"
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Engine-Level Connection Errors
  |--------------------------------------------------------------------------
  */

  io.engine.on(
    "connection_error",
    (error) => {
      logger.warn(
        {
          code: error.code,
          message: error.message,
          context: error.context,
          requestUrl: error.req?.url,
          requestIp:
            error.req?.socket?.remoteAddress
        },
        "Socket.IO engine connection error"
      );
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Client Connection
  |--------------------------------------------------------------------------
  */

  io.on("connection", (socket) => {
    const account = socket.auth || {};

    logger.info(
      {
        socketId: socket.id,
        accountId:
          account.id || null,
        accountType:
          account.type || null,
        transport:
          socket.conn.transport.name,
        ipAddress:
          socket.handshake.address
      },
      "Socket client connected"
    );

    /*
    |--------------------------------------------------------------------------
    | Register Standard Rooms
    |--------------------------------------------------------------------------
    */

    registerSocketModule({
      moduleName: "socketRooms",
      handler: socketRooms,
      io,
      socket
    });

    /*
    |--------------------------------------------------------------------------
    | Register Booking Events
    |--------------------------------------------------------------------------
    */

    registerSocketModule({
      moduleName: "bookingSocket",
      handler: bookingSocket,
      io,
      socket
    });

    /*
    |--------------------------------------------------------------------------
    | Register Notification Events
    |--------------------------------------------------------------------------
    */

    registerSocketModule({
      moduleName: "notificationSocket",
      handler: notificationSocket,
      io,
      socket
    });

    /*
    |--------------------------------------------------------------------------
    | Register Wallet Events
    |--------------------------------------------------------------------------
    */

    registerSocketModule({
      moduleName: "walletSocket",
      handler: walletSocket,
      io,
      socket
    });

    /*
    |--------------------------------------------------------------------------
    | Transport Upgrade Logging
    |--------------------------------------------------------------------------
    */

    socket.conn.on("upgrade", (transport) => {
      logger.debug(
        {
          socketId: socket.id,
          transport: transport.name
        },
        "Socket transport upgraded"
      );
    });

    /*
    |--------------------------------------------------------------------------
    | Generic Client Ping
    |--------------------------------------------------------------------------
    */

    socket.on(
      "client_ping",
      (payload = {}, callback) => {
        const response = {
          success: true,
          event: "server_pong",
          timestamp: new Date().toISOString(),
          data: payload
        };

        if (typeof callback === "function") {
          callback(response);
          return;
        }

        socket.emit(
          "server_pong",
          response
        );
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Client Error
    |--------------------------------------------------------------------------
    */

    socket.on("error", (error) => {
      logger.warn(
        {
          socketId: socket.id,
          accountId:
            socket.auth?.id || null,
          accountType:
            socket.auth?.type || null,
          error:
            error instanceof Error
              ? {
                  message: error.message,
                  stack: error.stack
                }
              : error
        },
        "Socket client error"
      );
    });

    /*
    |--------------------------------------------------------------------------
    | Disconnecting
    |--------------------------------------------------------------------------
    */

    socket.on(
      "disconnecting",
      (reason) => {
        logger.debug(
          {
            socketId: socket.id,
            reason,
            rooms: Array.from(
              socket.rooms
            )
          },
          "Socket client is disconnecting"
        );
      }
    );

    /*
    |--------------------------------------------------------------------------
    | Disconnected
    |--------------------------------------------------------------------------
    */

    socket.on(
      "disconnect",
      (reason) => {
        logger.info(
          {
            socketId: socket.id,
            accountId:
              socket.auth?.id || null,
            accountType:
              socket.auth?.type || null,
            reason
          },
          "Socket client disconnected"
        );
      }
    );
  });

  ioInstance = io;

  logger.info(
    {
      allowedOrigins:
        getAllowedOrigins(),
      pingTimeout:
        io.opts.pingTimeout,
      pingInterval:
        io.opts.pingInterval
    },
    "Socket.IO initialized successfully"
  );

  return io;
};

/*
|--------------------------------------------------------------------------
| Get Socket.IO Instance
|--------------------------------------------------------------------------
| Services is function ko use karke events emit kar sakti hain.
*/

const getIO = () => {
  if (!ioInstance) {
    throw new Error(
      "Socket.IO has not been initialized yet"
    );
  }

  return ioInstance;
};

/*
|--------------------------------------------------------------------------
| Check Socket Initialization
|--------------------------------------------------------------------------
*/

const isSocketInitialized = () => {
  return Boolean(ioInstance);
};

/*
|--------------------------------------------------------------------------
| Close Socket.IO
|--------------------------------------------------------------------------
*/

const closeSocket = async () => {
  if (!ioInstance) {
    return;
  }

  const io = ioInstance;

  await new Promise((resolve) => {
    io.close(() => {
      resolve();
    });
  });

  ioInstance = null;

  logger.info(
    "Socket.IO server closed successfully"
  );
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = initializeSocket;
module.exports.getIO = getIO;
module.exports.closeSocket = closeSocket;
module.exports.isSocketInitialized =
  isSocketInitialized;