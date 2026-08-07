const logger = require("../config/logger");

const {
  roomNames
} = require("./socketRooms");

/*
|--------------------------------------------------------------------------
| Notification Events
|--------------------------------------------------------------------------
*/

const NOTIFICATION_EVENTS = Object.freeze({
  SUBSCRIBE: "notification:subscribe",
  UNSUBSCRIBE: "notification:unsubscribe",

  NEW: "notification:new",
  READ: "notification:read",
  READ_ALL: "notification:read-all",
  DELETE: "notification:delete",
  COUNT: "notification:count",
  SYNC: "notification:sync"
});

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

const normalizePositiveId = (value) => {
  const id = Number(value);

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    return null;
  }

  return id;
};

const buildResponse = ({
  success = true,
  message,
  data = null
}) => ({
  success,
  message,
  data,
  timestamp: new Date().toISOString()
});

/*
|--------------------------------------------------------------------------
| Register Notification Events
|--------------------------------------------------------------------------
*/

const notificationSocket = (
  io,
  socket
) => {
  /*
  |--------------------------------------------------------------------------
  | Subscribe
  |--------------------------------------------------------------------------
  */

  socket.on(
    NOTIFICATION_EVENTS.SUBSCRIBE,
    (_, callback) => {
      callback?.(
        buildResponse({
          message:
            "Notification channel subscribed successfully"
        })
      );
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Unsubscribe
  |--------------------------------------------------------------------------
  */

  socket.on(
    NOTIFICATION_EVENTS.UNSUBSCRIBE,
    (_, callback) => {
      callback?.(
        buildResponse({
          message:
            "Notification channel unsubscribed successfully"
        })
      );
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Read Notification
  |--------------------------------------------------------------------------
  | Database update HTTP API karegi.
  |--------------------------------------------------------------------------
  */

  socket.on(
    NOTIFICATION_EVENTS.READ,
    (payload = {}, callback) => {
      callback?.(
        buildResponse({
          message:
            "Use notification API to mark notification as read.",
          data: {
            notification_id:
              payload.notification_id ||
              null
          }
        })
      );
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Read All
  |--------------------------------------------------------------------------
  */

  socket.on(
    NOTIFICATION_EVENTS.READ_ALL,
    (_, callback) => {
      callback?.(
        buildResponse({
          message:
            "Use notification API to mark all notifications as read."
        })
      );
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Sync
  |--------------------------------------------------------------------------
  */

  socket.on(
    NOTIFICATION_EVENTS.SYNC,
    (_, callback) => {
      callback?.(
        buildResponse({
          message:
            "Fetch latest notifications using Notification API."
        })
      );
    }
  );

  socket.on("disconnect", () => {
    logger.debug(
      {
        socketId: socket.id
      },
      "Notification socket disconnected"
    );
  });
};

/*
|--------------------------------------------------------------------------
| Emit Helpers
|--------------------------------------------------------------------------
*/

const emitToUser = ({
  io,
  userId,
  notification
}) => {
  const id =
    normalizePositiveId(userId);

  if (!id) return false;

  io.to(roomNames.user(id)).emit(
    NOTIFICATION_EVENTS.NEW,
    buildResponse({
      message:
        "New notification received",
      data: notification
    })
  );

  return true;
};

const emitToVendor = ({
  io,
  vendorId,
  notification
}) => {
  const id =
    normalizePositiveId(
      vendorId
    );

  if (!id) return false;

  io.to(roomNames.vendor(id)).emit(
    NOTIFICATION_EVENTS.NEW,
    buildResponse({
      message:
        "New notification received",
      data: notification
    })
  );

  return true;
};

const emitToDriver = ({
  io,
  driverId,
  notification
}) => {
  const id =
    normalizePositiveId(
      driverId
    );

  if (!id) return false;

  io.to(roomNames.driver(id)).emit(
    NOTIFICATION_EVENTS.NEW,
    buildResponse({
      message:
        "New notification received",
      data: notification
    })
  );

  return true;
};

const emitToAdmin = ({
  io,
  notification
}) => {
  io.to(roomNames.admin()).emit(
    NOTIFICATION_EVENTS.NEW,
    buildResponse({
      message:
        "New notification received",
      data: notification
    })
  );

  return true;
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = notificationSocket;

module.exports.NOTIFICATION_EVENTS =
  NOTIFICATION_EVENTS;

module.exports.emitToUser =
  emitToUser;

module.exports.emitToVendor =
  emitToVendor;

module.exports.emitToDriver =
  emitToDriver;

module.exports.emitToAdmin =
  emitToAdmin;