const { rateLimit } = require("express-rate-limit");
const environment = require("./environment");

const globalRateLimiter = rateLimit({
  windowMs: environment.rateLimit.windowMs,
  limit: environment.rateLimit.maxRequests,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many requests. Please try again later.",
    error_code: "RATE_LIMIT_EXCEEDED",
    errors: null
  }
});

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many authentication attempts. Please try again later.",
    error_code: "AUTH_RATE_LIMIT_EXCEEDED",
    errors: null
  }
});

module.exports = {
  globalRateLimiter,
  authRateLimiter
};