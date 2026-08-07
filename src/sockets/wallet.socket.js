const logger = require("../config/logger");

const {
  roomNames
} = require("./socketRooms");

/*
|--------------------------------------------------------------------------
| Wallet Socket Events
|--------------------------------------------------------------------------
*/

const WALLET_SOCKET_EVENTS = Object.freeze({
  SUBSCRIBE: "wallet:subscribe",
  UNSUBSCRIBE: "wallet:unsubscribe",
  REQUEST_SYNC: "wallet:request-sync",

  BALANCE_UPDATED: "wallet:balance-updated",
  CREDITED: "wallet:credited",
  DEBITED: "wallet:debited",
  COMMISSION_DEDUCTED:
    "wallet:commission-deducted",
  REFUNDED: "wallet:refunded",
  ADJUSTED: "wallet:adjusted",
  LOW_BALANCE: "wallet:low-balance",

  ERROR: "wallet:error"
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

const normalizeAmount = (value) => {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return null;
  }

  return Number(amount.toFixed(2));
};

const buildResponse = ({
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
      errorCode || "WALLET_SOCKET_ERROR";
  }

  return response;
};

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
| Wallet Room Name
|--------------------------------------------------------------------------
*/

const walletRoom = (vendorId) => {
  return `wallet:vendor:${vendorId}`;
};

/*
|--------------------------------------------------------------------------
| Register Wallet Socket Listeners
|--------------------------------------------------------------------------
*/

const walletSocket = (
  io,
  socket
) => {
  /*
  |--------------------------------------------------------------------------
  | Subscribe to Own Wallet
  |--------------------------------------------------------------------------
  */

  socket.on(
    WALLET_SOCKET_EVENTS.SUBSCRIBE,
    async (
      payload = {},
      callback
    ) => {
      try {
        const accountType =
          socket.auth?.type;

        const accountId =
          normalizePositiveId(
            socket.auth?.id
          );

        if (
          accountType !== "vendor" &&
          accountType !== "admin"
        ) {
          return sendAcknowledgement(
            callback,
            buildResponse({
              success: false,
              message:
                "Only vendor and admin accounts can subscribe to wallet updates",
              errorCode:
                "WALLET_SUBSCRIPTION_FORBIDDEN"
            })
          );
        }

        let vendorId;

        if (accountType === "vendor") {
          vendorId = accountId;
        } else {
          vendorId =
            normalizePositiveId(
              payload.vendor_id
            );
        }

        if (!vendorId) {
          return sendAcknowledgement(
            callback,
            buildResponse({
              success: false,
              message:
                "Valid vendor ID is required",
              errorCode:
                "INVALID_VENDOR_ID"
            })
          );
        }

        const room =
          walletRoom(vendorId);

        await socket.join(room);

        logger.debug(
          {
            socketId: socket.id,
            accountId,
            accountType,
            vendorId,
            room
          },
          "Socket subscribed to wallet room"
        );

        return sendAcknowledgement(
          callback,
          buildResponse({
            success: true,
            message:
              "Subscribed to wallet updates successfully",
            data: {
              vendor_id: vendorId,
              room
            }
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
            error: error.message
          },
          "Wallet subscription failed"
        );

        return sendAcknowledgement(
          callback,
          buildResponse({
            success: false,
            message:
              "Unable to subscribe to wallet updates",
            errorCode:
              "WALLET_SUBSCRIPTION_FAILED"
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
    WALLET_SOCKET_EVENTS.UNSUBSCRIBE,
    async (
      payload = {},
      callback
    ) => {
      try {
        const accountType =
          socket.auth?.type;

        const accountId =
          normalizePositiveId(
            socket.auth?.id
          );

        let vendorId;

        if (accountType === "vendor") {
          vendorId = accountId;
        } else {
          vendorId =
            normalizePositiveId(
              payload.vendor_id
            );
        }

        if (!vendorId) {
          return sendAcknowledgement(
            callback,
            buildResponse({
              success: false,
              message:
                "Valid vendor ID is required",
              errorCode:
                "INVALID_VENDOR_ID"
            })
          );
        }

        const room =
          walletRoom(vendorId);

        await socket.leave(room);

        logger.debug(
          {
            socketId: socket.id,
            accountId,
            accountType,
            vendorId,
            room
          },
          "Socket unsubscribed from wallet room"
        );

        return sendAcknowledgement(
          callback,
          buildResponse({
            success: true,
            message:
              "Unsubscribed from wallet updates successfully",
            data: {
              vendor_id: vendorId,
              room
            }
          })
        );
      } catch (error) {
        return sendAcknowledgement(
          callback,
          buildResponse({
            success: false,
            message:
              "Unable to unsubscribe from wallet updates",
            errorCode:
              "WALLET_UNSUBSCRIPTION_FAILED"
          })
        );
      }
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Request Sync
  |--------------------------------------------------------------------------
  | Latest wallet balance HTTP API se fetch hoga.
  |--------------------------------------------------------------------------
  */

  socket.on(
    WALLET_SOCKET_EVENTS.REQUEST_SYNC,
    (
      payload = {},
      callback
    ) => {
      const accountType =
        socket.auth?.type;

      const vendorId =
        accountType === "vendor"
          ? normalizePositiveId(
              socket.auth?.id
            )
          : normalizePositiveId(
              payload.vendor_id
            );

      if (!vendorId) {
        return sendAcknowledgement(
          callback,
          buildResponse({
            success: false,
            message:
              "Valid vendor ID is required",
            errorCode:
              "INVALID_VENDOR_ID"
          })
        );
      }

      return sendAcknowledgement(
        callback,
        buildResponse({
          success: true,
          message:
            "Fetch the latest wallet details from the wallet API",
          data: {
            vendor_id: vendorId,
            sync_required: true
          }
        })
      );
    }
  );
};

/*
|--------------------------------------------------------------------------
| Resolve Socket.IO
|--------------------------------------------------------------------------
*/

const resolveIO = (io) => {
  if (
    io &&
    typeof io.to === "function"
  ) {
    return io;
  }

  throw new Error(
    "Valid Socket.IO instance is required"
  );
};

/*
|--------------------------------------------------------------------------
| Emit Wallet Event
|--------------------------------------------------------------------------
*/

const emitWalletEvent = ({
  io,
  vendorId,
  event,
  data
}) => {
  const socketIO =
    resolveIO(io);

  const normalizedVendorId =
    normalizePositiveId(vendorId);

  if (!normalizedVendorId) {
    throw new Error(
      "Valid vendor ID is required"
    );
  }

  const payload = {
    vendor_id:
      normalizedVendorId,
    ...(
      data &&
      typeof data === "object"
        ? data
        : {}
    )
  };

  socketIO
    .to(
      walletRoom(
        normalizedVendorId
      )
    )
    .emit(
      event,
      buildResponse({
        success: true,
        message:
          "Wallet update received",
        data: payload
      })
    );

  socketIO
    .to(
      roomNames.vendor(
        normalizedVendorId
      )
    )
    .emit(
      event,
      buildResponse({
        success: true,
        message:
          "Wallet update received",
        data: payload
      })
    );

  return true;
};

/*
|--------------------------------------------------------------------------
| Balance Updated
|--------------------------------------------------------------------------
*/

const emitBalanceUpdated = ({
  io,
  vendorId,
  balance,
  previousBalance = null,
  transactionId = null
}) => {
  const normalizedBalance =
    normalizeAmount(balance);

  if (normalizedBalance === null) {
    throw new Error(
      "Valid wallet balance is required"
    );
  }

  return emitWalletEvent({
    io,
    vendorId,
    event:
      WALLET_SOCKET_EVENTS
        .BALANCE_UPDATED,
    data: {
      balance:
        normalizedBalance,
      previous_balance:
        previousBalance === null
          ? null
          : normalizeAmount(
              previousBalance
            ),
      transaction_id:
        transactionId || null
    }
  });
};

/*
|--------------------------------------------------------------------------
| Wallet Credited
|--------------------------------------------------------------------------
*/

const emitWalletCredited = ({
  io,
  vendorId,
  amount,
  balance,
  transactionId = null,
  referenceNumber = null
}) => {
  return emitWalletEvent({
    io,
    vendorId,
    event:
      WALLET_SOCKET_EVENTS.CREDITED,
    data: {
      amount:
        normalizeAmount(amount),
      balance:
        normalizeAmount(balance),
      transaction_id:
        transactionId || null,
      reference_number:
        referenceNumber || null
    }
  });
};

/*
|--------------------------------------------------------------------------
| Wallet Debited
|--------------------------------------------------------------------------
*/

const emitWalletDebited = ({
  io,
  vendorId,
  amount,
  balance,
  transactionId = null,
  bookingId = null
}) => {
  return emitWalletEvent({
    io,
    vendorId,
    event:
      WALLET_SOCKET_EVENTS.DEBITED,
    data: {
      amount:
        normalizeAmount(amount),
      balance:
        normalizeAmount(balance),
      transaction_id:
        transactionId || null,
      booking_id:
        bookingId || null
    }
  });
};

/*
|--------------------------------------------------------------------------
| Commission Deducted
|--------------------------------------------------------------------------
*/

const emitCommissionDeducted = ({
  io,
  vendorId,
  amount,
  balance,
  bookingId,
  transactionId = null
}) => {
  return emitWalletEvent({
    io,
    vendorId,
    event:
      WALLET_SOCKET_EVENTS
        .COMMISSION_DEDUCTED,
    data: {
      amount:
        normalizeAmount(amount),
      balance:
        normalizeAmount(balance),
      booking_id:
        bookingId || null,
      transaction_id:
        transactionId || null
    }
  });
};

/*
|--------------------------------------------------------------------------
| Wallet Refunded
|--------------------------------------------------------------------------
*/

const emitWalletRefunded = ({
  io,
  vendorId,
  amount,
  balance,
  bookingId = null,
  transactionId = null
}) => {
  return emitWalletEvent({
    io,
    vendorId,
    event:
      WALLET_SOCKET_EVENTS.REFUNDED,
    data: {
      amount:
        normalizeAmount(amount),
      balance:
        normalizeAmount(balance),
      booking_id:
        bookingId,
      transaction_id:
        transactionId
    }
  });
};

/*
|--------------------------------------------------------------------------
| Low Balance Warning
|--------------------------------------------------------------------------
*/

const emitLowBalanceWarning = ({
  io,
  vendorId,
  balance,
  minimumWalletBalance
}) => {
  return emitWalletEvent({
    io,
    vendorId,
    event:
      WALLET_SOCKET_EVENTS.LOW_BALANCE,
    data: {
      balance:
        normalizeAmount(balance),
      minimum_wallet_balance:
        normalizeAmount(
          minimumWalletBalance
        )
    }
  });
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = walletSocket;

module.exports.WALLET_SOCKET_EVENTS =
  WALLET_SOCKET_EVENTS;

module.exports.walletRoom =
  walletRoom;

module.exports.emitWalletEvent =
  emitWalletEvent;

module.exports.emitBalanceUpdated =
  emitBalanceUpdated;

module.exports.emitWalletCredited =
  emitWalletCredited;

module.exports.emitWalletDebited =
  emitWalletDebited;

module.exports.emitCommissionDeducted =
  emitCommissionDeducted;

module.exports.emitWalletRefunded =
  emitWalletRefunded;

module.exports.emitLowBalanceWarning =
  emitLowBalanceWarning;