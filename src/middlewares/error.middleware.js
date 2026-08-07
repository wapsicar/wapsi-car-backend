const { ZodError } = require("zod");
const logger = require("../config/logger");
const environment = require("../config/environment");

const MYSQL_ERROR_CODES = {
  ER_DUP_ENTRY: {
    statusCode: 409,
    errorCode: "DUPLICATE_RECORD",
    message: "Record already exists"
  },

  ER_NO_REFERENCED_ROW_2: {
    statusCode: 400,
    errorCode: "INVALID_REFERENCE",
    message: "Related record does not exist"
  },

  ER_ROW_IS_REFERENCED_2: {
    statusCode: 409,
    errorCode: "RECORD_IN_USE",
    message: "This record is currently being used"
  },

  ER_BAD_NULL_ERROR: {
    statusCode: 400,
    errorCode: "REQUIRED_FIELD_MISSING",
    message: "A required field is missing"
  },

  ER_DATA_TOO_LONG: {
    statusCode: 400,
    errorCode: "VALUE_TOO_LONG",
    message: "One of the provided values is too long"
  },

  ER_TRUNCATED_WRONG_VALUE_FOR_FIELD: {
    statusCode: 400,
    errorCode: "INVALID_FIELD_VALUE",
    message: "Invalid value provided for a field"
  },

  ER_CHECK_CONSTRAINT_VIOLATED: {
    statusCode: 400,
    errorCode: "CONSTRAINT_VIOLATION",
    message: "Provided data violates a business rule"
  },

  ER_LOCK_DEADLOCK: {
    statusCode: 409,
    errorCode: "DATABASE_DEADLOCK",
    message: "Request conflicted with another operation. Please try again"
  },

  ER_LOCK_WAIT_TIMEOUT: {
    statusCode: 409,
    errorCode: "DATABASE_LOCK_TIMEOUT",
    message: "Request took too long due to another operation. Please try again"
  }
};

const formatZodErrors = (error) => {
  return error.issues.map((issue) => ({
    field: issue.path.join("."),
    message: issue.message,
    code: issue.code
  }));
};

const formatDuplicateMessage = (error) => {
  const message = String(error.sqlMessage || error.message || "");

  if (message.includes("uq_users_mobile")) {
    return {
      errorCode: "DUPLICATE_MOBILE",
      message: "This mobile number is already registered"
    };
  }

  if (message.includes("uq_users_email")) {
    return {
      errorCode: "DUPLICATE_EMAIL",
      message: "This email address is already registered"
    };
  }

  if (message.includes("uq_vendors_mobile")) {
    return {
      errorCode: "DUPLICATE_MOBILE",
      message: "This vendor mobile number is already registered"
    };
  }

  if (message.includes("uq_vendors_email")) {
    return {
      errorCode: "DUPLICATE_EMAIL",
      message: "This vendor email address is already registered"
    };
  }

  if (
    message.includes("uq_vendors_cnic") ||
    message.includes("uq_drivers_cnic")
  ) {
    return {
      errorCode: "DUPLICATE_CNIC",
      message: "This CNIC is already registered"
    };
  }

  if (message.includes("uq_drivers_licence_number")) {
    return {
      errorCode: "DUPLICATE_LICENCE_NUMBER",
      message: "This driving licence number is already registered"
    };
  }

  if (message.includes("uq_vehicles_registration_number")) {
    return {
      errorCode: "DUPLICATE_VEHICLE_NUMBER",
      message: "This vehicle registration number is already registered"
    };
  }

  if (message.includes("uq_bookings_booking_number")) {
    return {
      errorCode: "DUPLICATE_BOOKING_NUMBER",
      message: "Booking number already exists"
    };
  }

  return {
    errorCode: "DUPLICATE_RECORD",
    message: "Record already exists"
  };
};

const errorMiddleware = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = error.statusCode || 500;
  let errorCode = error.errorCode || "INTERNAL_SERVER_ERROR";
  let message = error.message || "Internal server error";
  let errors = error.errors || null;

  if (error instanceof ZodError) {
    statusCode = 422;
    errorCode = "VALIDATION_ERROR";
    message = "Validation failed";
    errors = formatZodErrors(error);
  }

  if (error.code && MYSQL_ERROR_CODES[error.code]) {
    const mysqlError = MYSQL_ERROR_CODES[error.code];

    statusCode = mysqlError.statusCode;
    errorCode = mysqlError.errorCode;
    message = mysqlError.message;

    if (error.code === "ER_DUP_ENTRY") {
      const duplicateError = formatDuplicateMessage(error);

      errorCode = duplicateError.errorCode;
      message = duplicateError.message;
    }
  }

  if (
    error.name === "JsonWebTokenError" ||
    error.name === "TokenExpiredError" ||
    error.name === "NotBeforeError"
  ) {
    statusCode = 401;
    errorCode =
      error.name === "TokenExpiredError"
        ? "TOKEN_EXPIRED"
        : "INVALID_TOKEN";

    message =
      error.name === "TokenExpiredError"
        ? "Authentication token has expired"
        : "Authentication token is invalid";
  }

  if (error.code === "LIMIT_FILE_SIZE") {
    statusCode = 413;
    errorCode = "FILE_TOO_LARGE";
    message = "Uploaded file exceeds the allowed size";
  }

  if (error.code === "LIMIT_UNEXPECTED_FILE") {
    statusCode = 400;
    errorCode = "UNEXPECTED_FILE";
    message = "Unexpected file field received";
  }

  const logPayload = {
    requestId: req.requestId || null,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    statusCode,
    errorCode,
    message,
    stack: error.stack
  };

  if (statusCode >= 500) {
    logger.error(logPayload, "Request failed");
  } else {
    logger.warn(logPayload, "Request rejected");
  }

  const response = {
    success: false,
    message,
    error_code: errorCode,
    errors
  };

  if (environment.app.isDevelopment && statusCode >= 500) {
    response.debug = {
      name: error.name,
      stack: error.stack
    };
  }

  return res.status(statusCode).json(response);
};

module.exports = errorMiddleware;