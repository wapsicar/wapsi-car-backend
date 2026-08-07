const logger = require("../config/logger");

const {
  roomNames
} = require("./socketRooms");

/*
|--------------------------------------------------------------------------
| Booking Socket Events
|--------------------------------------------------------------------------
*/

const BOOKING_SOCKET_EVENTS = Object.freeze({
  SUBSCRIBE: "booking:subscribe",
  UNSUBSCRIBE: "booking:unsubscribe",

  NEW_BOOKING: "booking:new",
  SEARCHING: "booking:searching",
  VENDOR_ACCEPTED: "booking:vendor-accepted",
  VENDOR_REJECTED: "booking:vendor-rejected",
  COUNTER_OFFER_CREATED:
    "booking:counter-offer-created",
  COUNTER_OFFER_ACCEPTED:
    "booking:counter-offer-accepted",
  COUNTER_OFFER_REJECTED:
    "booking:counter-offer-rejected",
  DRIVER_ASSIGNED: "booking:driver-assigned",
  STATUS_UPDATED: "booking:status-updated",
  CANCELLED: "booking:cancelled",
  EXPIRED: "booking:expired",

  REQUEST_SYNC: "booking:request-sync",
  SYNC_REQUIRED: "booking:sync-required",

  ERROR: "booking:error"
});

/*
|--------------------------------------------------------------------------
| Valid Positive ID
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

/*
|--------------------------------------------------------------------------
| Safe Acknowledgement
|--------------------------------------------------------------------------
*/

const sendAcknowledgement = (
  callback,
  payload
) => {
  if (typeof callback === "function") {
    callback(payload);
  }
};

/*
|--------------------------------------------------------------------------
| Build Socket Response
|--------------------------------------------------------------------------
*/

const buildSocketResponse = ({
  success = true,
  message,
  data = null,
  errorCode = null
}) => {
  const response = {
    success,
    message,
    data,
    timestamp: new Date().toISOString()
  };

  if (!success) {
    response.error_code =
      errorCode || "SOCKET_EVENT_FAILED";
  }

  return response;
};

/*
|--------------------------------------------------------------------------
| Booking Room Access
|--------------------------------------------------------------------------
| Ye basic account-type access check hai.
|
| Final booking ownership/authorization HTTP service aur database layer mein
| verify hogi. Socket room ko sensitive booking data ka source of truth nahi
| samjha jayega.
*/

const canSubscribeToBooking = (
  socket
) => {
  const accountType =
    socket.auth?.type;

  return [
    "admin",
    "vendor",
    "driver",
    "user"
  ].includes(accountType);
};

/*
|--------------------------------------------------------------------------
| Subscribe to Booking Room
|--------------------------------------------------------------------------
*/

const subscribeToBooking = async ({
  socket,
  bookingId
}) => {
  const normalizedBookingId =
    normalizePositiveId(bookingId);

  if (!normalizedBookingId) {
    throw Object.assign(
      new Error(
        "Valid booking ID is required"
      ),
      {
        errorCode:
          "INVALID_BOOKING_ID"
      }
    );
  }

  if (
    !canSubscribeToBooking(socket)
  ) {
    throw Object.assign(
      new Error(
        "Account is not allowed to subscribe to booking updates"
      ),
      {
        errorCode:
          "BOOKING_SUBSCRIPTION_FORBIDDEN"
      }
    );
  }

  const room =
    roomNames.booking(
      normalizedBookingId
    );

  await socket.join(room);

  logger.debug(
    {
      socketId: socket.id,
      accountId:
        socket.auth?.id || null,
      accountType:
        socket.auth?.type || null,
      bookingId:
        normalizedBookingId,
      room
    },
    "Socket subscribed to booking room"
  );

  return {
    booking_id:
      normalizedBookingId,
    room
  };
};

/*
|--------------------------------------------------------------------------
| Unsubscribe from Booking Room
|--------------------------------------------------------------------------
*/

const unsubscribeFromBooking = async ({
  socket,
  bookingId
}) => {
  const normalizedBookingId =
    normalizePositiveId(bookingId);

  if (!normalizedBookingId) {
    throw Object.assign(
      new Error(
        "Valid booking ID is required"
      ),
      {
        errorCode:
          "INVALID_BOOKING_ID"
      }
    );
  }

  const room =
    roomNames.booking(
      normalizedBookingId
    );

  await socket.leave(room);

  logger.debug(
    {
      socketId: socket.id,
      accountId:
        socket.auth?.id || null,
      accountType:
        socket.auth?.type || null,
      bookingId:
        normalizedBookingId,
      room
    },
    "Socket unsubscribed from booking room"
  );

  return {
    booking_id:
      normalizedBookingId,
    room
  };
};

/*
|--------------------------------------------------------------------------
| Register Booking Socket Listeners
|--------------------------------------------------------------------------
*/

const bookingSocket = (
  io,
  socket
) => {
  /*
  |--------------------------------------------------------------------------
  | Subscribe
  |--------------------------------------------------------------------------
  */

  socket.on(
    BOOKING_SOCKET_EVENTS.SUBSCRIBE,
    async (
      payload = {},
      callback
    ) => {
      try {
        const result =
          await subscribeToBooking({
            socket,
            bookingId:
              payload.booking_id
          });

        return sendAcknowledgement(
          callback,
          buildSocketResponse({
            success: true,
            message:
              "Subscribed to booking updates successfully",
            data: result
          })
        );
      } catch (error) {
        logger.warn(
          {
            socketId: socket.id,
            accountId:
              socket.auth?.id || null,
            accountType:
              socket.auth?.type || null,
            bookingId:
              payload?.booking_id ||
              null,
            error: error.message
          },
          "Booking subscription failed"
        );

        return sendAcknowledgement(
          callback,
          buildSocketResponse({
            success: false,
            message:
              error.message,
            errorCode:
              error.errorCode ||
              "BOOKING_SUBSCRIPTION_FAILED"
          })
        );
      }
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Unsubscribe
  |--------------------------------------------------------------------------
  */

  socket.on(
    BOOKING_SOCKET_EVENTS.UNSUBSCRIBE,
    async (
      payload = {},
      callback
    ) => {
      try {
        const result =
          await unsubscribeFromBooking({
            socket,
            bookingId:
              payload.booking_id
          });

        return sendAcknowledgement(
          callback,
          buildSocketResponse({
            success: true,
            message:
              "Unsubscribed from booking updates successfully",
            data: result
          })
        );
      } catch (error) {
        logger.warn(
          {
            socketId: socket.id,
            accountId:
              socket.auth?.id || null,
            accountType:
              socket.auth?.type || null,
            bookingId:
              payload?.booking_id ||
              null,
            error: error.message
          },
          "Booking unsubscription failed"
        );

        return sendAcknowledgement(
          callback,
          buildSocketResponse({
            success: false,
            message:
              error.message,
            errorCode:
              error.errorCode ||
              "BOOKING_UNSUBSCRIPTION_FAILED"
          })
        );
      }
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Request Booking Sync
  |--------------------------------------------------------------------------
  | Client reconnect hone ke baad fresh booking data HTTP API se fetch karega.
  | Socket sensitive booking detail directly return nahi karega.
  |--------------------------------------------------------------------------
  */

  socket.on(
    BOOKING_SOCKET_EVENTS.REQUEST_SYNC,
    (
      payload = {},
      callback
    ) => {
      const bookingId =
        normalizePositiveId(
          payload.booking_id
        );

      if (!bookingId) {
        return sendAcknowledgement(
          callback,
          buildSocketResponse({
            success: false,
            message:
              "Valid booking ID is required",
            errorCode:
              "INVALID_BOOKING_ID"
          })
        );
      }

      return sendAcknowledgement(
        callback,
        buildSocketResponse({
          success: true,
          message:
            "Fetch the latest booking state from the booking details API",
          data: {
            booking_id:
              bookingId,
            sync_required:
              true
          }
        })
      );
    }
  );
};

/*
|--------------------------------------------------------------------------
| Safe IO Resolver
|--------------------------------------------------------------------------
*/

const resolveIO = (
  ioOrGetter
) => {
  if (
    ioOrGetter &&
    typeof ioOrGetter.to ===
      "function"
  ) {
    return ioOrGetter;
  }

  throw new Error(
    "Valid Socket.IO instance is required"
  );
};

/*
|--------------------------------------------------------------------------
| Emit to Booking Room
|--------------------------------------------------------------------------
*/

const emitToBooking = ({
  io,
  bookingId,
  event,
  data = null
}) => {
  const socketIO =
    resolveIO(io);

  const normalizedBookingId =
    normalizePositiveId(bookingId);

  if (!normalizedBookingId) {
    throw new Error(
      "Valid booking ID is required"
    );
  }

  const room =
    roomNames.booking(
      normalizedBookingId
    );

  socketIO
    .to(room)
    .emit(
      event,
      buildSocketResponse({
        success: true,
        message:
          "Booking update received",
        data: {
          booking_id:
            normalizedBookingId,
          ...(
            data &&
            typeof data === "object"
              ? data
              : {
                  value: data
                }
          )
        }
      })
    );

  return true;
};

/*
|--------------------------------------------------------------------------
| Emit New Booking to Vendors
|--------------------------------------------------------------------------
*/

const emitNewBookingToVendors = ({
  io,
  vendorIds,
  booking
}) => {
  const socketIO =
    resolveIO(io);

  if (
    !Array.isArray(vendorIds) ||
    vendorIds.length === 0
  ) {
    return 0;
  }

  const uniqueVendorIds = [
    ...new Set(
      vendorIds
        .map(normalizePositiveId)
        .filter(Boolean)
    )
  ];

  uniqueVendorIds.forEach(
    (vendorId) => {
      socketIO
        .to(
          roomNames.vendor(
            vendorId
          )
        )
        .emit(
          BOOKING_SOCKET_EVENTS
            .NEW_BOOKING,
          buildSocketResponse({
            success: true,
            message:
              "New booking request received",
            data: booking
          })
        );
    }
  );

  return uniqueVendorIds.length;
};

/*
|--------------------------------------------------------------------------
| Emit Booking Event to User
|--------------------------------------------------------------------------
*/

const emitBookingEventToUser = ({
  io,
  userId,
  event,
  data
}) => {
  const socketIO =
    resolveIO(io);

  const normalizedUserId =
    normalizePositiveId(userId);

  if (!normalizedUserId) {
    throw new Error(
      "Valid user ID is required"
    );
  }

  socketIO
    .to(
      roomNames.user(
        normalizedUserId
      )
    )
    .emit(
      event,
      buildSocketResponse({
        success: true,
        message:
          "Booking update received",
        data
      })
    );

  return true;
};

/*
|--------------------------------------------------------------------------
| Emit Booking Event to Vendor
|--------------------------------------------------------------------------
*/

const emitBookingEventToVendor = ({
  io,
  vendorId,
  event,
  data
}) => {
  const socketIO =
    resolveIO(io);

  const normalizedVendorId =
    normalizePositiveId(
      vendorId
    );

  if (!normalizedVendorId) {
    throw new Error(
      "Valid vendor ID is required"
    );
  }

  socketIO
    .to(
      roomNames.vendor(
        normalizedVendorId
      )
    )
    .emit(
      event,
      buildSocketResponse({
        success: true,
        message:
          "Booking update received",
        data
      })
    );

  return true;
};

/*
|--------------------------------------------------------------------------
| Emit Booking Event to Driver
|--------------------------------------------------------------------------
*/

const emitBookingEventToDriver = ({
  io,
  driverId,
  event,
  data
}) => {
  const socketIO =
    resolveIO(io);

  const normalizedDriverId =
    normalizePositiveId(
      driverId
    );

  if (!normalizedDriverId) {
    throw new Error(
      "Valid driver ID is required"
    );
  }

  socketIO
    .to(
      roomNames.driver(
        normalizedDriverId
      )
    )
    .emit(
      event,
      buildSocketResponse({
        success: true,
        message:
          "Booking update received",
        data
      })
    );

  return true;
};

/*
|--------------------------------------------------------------------------
| Emit Booking Event to Admins
|--------------------------------------------------------------------------
*/

const emitBookingEventToAdmins = ({
  io,
  event,
  data
}) => {
  const socketIO =
    resolveIO(io);

  socketIO
    .to(
      roomNames.admin()
    )
    .emit(
      event,
      buildSocketResponse({
        success: true,
        message:
          "Booking update received",
        data
      })
    );

  return true;
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = bookingSocket;

module.exports.BOOKING_SOCKET_EVENTS =
  BOOKING_SOCKET_EVENTS;

module.exports.emitToBooking =
  emitToBooking;

module.exports.emitNewBookingToVendors =
  emitNewBookingToVendors;

module.exports.emitBookingEventToUser =
  emitBookingEventToUser;

module.exports.emitBookingEventToVendor =
  emitBookingEventToVendor;

module.exports.emitBookingEventToDriver =
  emitBookingEventToDriver;

module.exports.emitBookingEventToAdmins =
  emitBookingEventToAdmins;