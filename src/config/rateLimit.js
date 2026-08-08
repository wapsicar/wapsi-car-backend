const { rateLimit } = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const environment = require("./environment");
const { getRedisClient } = require("./redis");

const createStore = (prefix) => environment.app.isTest ? undefined : new RedisStore({
  prefix: `rate-limit:${prefix}:`,
  sendCommand: (command, ...args) => getRedisClient().call(command, ...args)
});

const globalRateLimiter = rateLimit({
  windowMs: environment.rateLimit.windowMs,
  limit: environment.rateLimit.maxRequests,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  store: createStore("global"),
  skip: (req) => req.path === `${environment.app.apiPrefix}/health` || req.path === `${environment.app.apiPrefix}/ready`,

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
  store: createStore("auth"),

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
