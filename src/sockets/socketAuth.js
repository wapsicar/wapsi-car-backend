const jwt = require("jsonwebtoken");

const logger = require("../config/logger");

/*
|--------------------------------------------------------------------------
| Supported Account Types
|--------------------------------------------------------------------------
*/

const SUPPORTED_ACCOUNT_TYPES = new Set([
  "admin",
  "vendor",
  "driver",
  "user"
]);

/*
|--------------------------------------------------------------------------
| Create Socket Authentication Error
|--------------------------------------------------------------------------
*/

const createSocketAuthError = (
  message,
  errorCode = "SOCKET_AUTHENTICATION_FAILED",
  details = null
) => {
  const error = new Error(message);

  error.data = {
    success: false,
    error_code: errorCode,
    details
  };

  return error;
};

/*
|--------------------------------------------------------------------------
| Extract Bearer Token
|--------------------------------------------------------------------------
| Supported locations:
|
| socket.handshake.auth.token
| socket.handshake.auth.access_token
| Authorization: Bearer TOKEN
| access_token query parameter
|--------------------------------------------------------------------------
*/

const extractAccessToken = (socket) => {
  const authToken =
    socket.handshake?.auth?.token ||
    socket.handshake?.auth?.access_token ||
    null;

  if (
    typeof authToken === "string" &&
    authToken.trim()
  ) {
    return authToken
      .replace(/^Bearer\s+/i, "")
      .trim();
  }

  const authorizationHeader =
    socket.handshake?.headers?.authorization;

  if (
    typeof authorizationHeader === "string" &&
    authorizationHeader.trim()
  ) {
    const [scheme, token] =
      authorizationHeader.trim().split(/\s+/);

    if (
      scheme?.toLowerCase() === "bearer" &&
      token
    ) {
      return token.trim();
    }
  }

  const queryToken =
    socket.handshake?.query?.access_token ||
    socket.handshake?.query?.token ||
    null;

  if (
    typeof queryToken === "string" &&
    queryToken.trim()
  ) {
    return queryToken
      .replace(/^Bearer\s+/i, "")
      .trim();
  }

  return null;
};

/*
|--------------------------------------------------------------------------
| Resolve Account ID
|--------------------------------------------------------------------------
*/

const resolveAccountId = (decoded) => {
  const accountId =
    decoded.id ||
    decoded.sub ||
    decoded.user_id ||
    decoded.account_id ||
    null;

  const parsedAccountId = Number(accountId);

  if (
    !Number.isInteger(parsedAccountId) ||
    parsedAccountId <= 0
  ) {
    return null;
  }

  return parsedAccountId;
};

/*
|--------------------------------------------------------------------------
| Resolve Account Type
|--------------------------------------------------------------------------
*/

const resolveAccountType = (decoded) => {
  const accountType =
    decoded.type ||
    decoded.userType ||
    decoded.user_type ||
    decoded.account_type ||
    null;

  if (typeof accountType !== "string") {
    return null;
  }

  return accountType.trim().toLowerCase();
};

/*
|--------------------------------------------------------------------------
| Resolve JWT Secret
|--------------------------------------------------------------------------
*/

const getJwtSecret = () => {
  const jwtSecret = process.env.JWT_SECRET;

  if (
    typeof jwtSecret !== "string" ||
    jwtSecret.trim().length < 16
  ) {
    throw new Error(
      "JWT_SECRET is missing or invalid"
    );
  }

  return jwtSecret.trim();
};

/*
|--------------------------------------------------------------------------
| Verify Access Token
|--------------------------------------------------------------------------
*/

const verifyAccessToken = (token) => {
  return jwt.verify(
    token,
    getJwtSecret(),
    {
      algorithms: ["HS256"]
    }
  );
};

/*
|--------------------------------------------------------------------------
| Socket Authentication Middleware
|--------------------------------------------------------------------------
*/

const socketAuth = async (
  socket,
  next
) => {
  try {
    const accessToken =
      extractAccessToken(socket);

    if (!accessToken) {
      return next(
        createSocketAuthError(
          "Access token is required for socket connection",
          "SOCKET_ACCESS_TOKEN_REQUIRED"
        )
      );
    }

    let decoded;

    try {
      decoded =
        verifyAccessToken(accessToken);
    } catch (error) {
      if (
        error.name ===
        "TokenExpiredError"
      ) {
        return next(
          createSocketAuthError(
            "Socket access token has expired",
            "SOCKET_ACCESS_TOKEN_EXPIRED"
          )
        );
      }

      if (
        error.name ===
        "JsonWebTokenError"
      ) {
        return next(
          createSocketAuthError(
            "Socket access token is invalid",
            "SOCKET_INVALID_ACCESS_TOKEN"
          )
        );
      }

      if (
        error.name ===
        "NotBeforeError"
      ) {
        return next(
          createSocketAuthError(
            "Socket access token is not active yet",
            "SOCKET_ACCESS_TOKEN_NOT_ACTIVE"
          )
        );
      }

      throw error;
    }

    const accountId =
      resolveAccountId(decoded);

    const accountType =
      resolveAccountType(decoded);

    if (!accountId) {
      return next(
        createSocketAuthError(
          "Socket token does not contain a valid account ID",
          "SOCKET_INVALID_ACCOUNT_ID"
        )
      );
    }

    if (
      !accountType ||
      !SUPPORTED_ACCOUNT_TYPES.has(
        accountType
      )
    ) {
      return next(
        createSocketAuthError(
          "Socket token contains an invalid account type",
          "SOCKET_INVALID_ACCOUNT_TYPE"
        )
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Attach Authenticated Account to Socket
    |--------------------------------------------------------------------------
    */

    socket.auth = {
      id: accountId,
      type: accountType,
      role:
        decoded.role || null,
      permissions:
        Array.isArray(
          decoded.permissions
        )
          ? decoded.permissions
          : [],
      token_id:
        decoded.jti || null,
      issued_at:
        decoded.iat || null,
      expires_at:
        decoded.exp || null
    };

    /*
    |--------------------------------------------------------------------------
    | Additional Socket Context
    |--------------------------------------------------------------------------
    */

    socket.data = {
      ...(socket.data || {}),

      auth: socket.auth,

      account_id:
        accountId,

      account_type:
        accountType,

      device_name:
        socket.handshake?.auth
          ?.device_name ||
        socket.handshake?.headers?.[
          "x-device-name"
        ] ||
        socket.handshake?.headers?.[
          "user-agent"
        ] ||
        null,

      ip_address:
        socket.handshake?.headers?.[
          "x-forwarded-for"
        ]
          ?.split(",")[0]
          ?.trim() ||
        socket.handshake?.address ||
        socket.request?.socket
          ?.remoteAddress ||
        null,

      connected_at:
        new Date().toISOString()
    };

    logger.debug(
      {
        socketId: socket.id,
        accountId,
        accountType,
        role:
          socket.auth.role,
        ipAddress:
          socket.data.ip_address
      },
      "Socket authentication successful"
    );

    return next();
  } catch (error) {
    logger.error(
      {
        socketId:
          socket.id || null,
        error: error.message,
        stack: error.stack
      },
      "Unexpected socket authentication error"
    );

    return next(
      createSocketAuthError(
        "Socket authentication failed",
        "SOCKET_AUTHENTICATION_FAILED"
      )
    );
  }
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = socketAuth;

module.exports.extractAccessToken =
  extractAccessToken;

module.exports.resolveAccountId =
  resolveAccountId;

module.exports.resolveAccountType =
  resolveAccountType;