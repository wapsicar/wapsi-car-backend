const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const cookieParser = require("cookie-parser");
const hpp = require("hpp");
const pinoHttp = require("pino-http");

const environment = require("./config/environment");
const corsOptions = require("./config/cors");
const { globalRateLimiter } = require("./config/rateLimit");

const requestIdMiddleware = require("./middlewares/requestId.middleware");
const notFoundMiddleware = require("./middlewares/notFound.middleware");
const errorMiddleware = require("./middlewares/error.middleware");
const activityLogMiddleware = require("./middlewares/activityLog.middleware");

const apiRoutes = require("./routes");

const app = express();

/*
|--------------------------------------------------------------------------
| Disable Express Information Header
|--------------------------------------------------------------------------
*/

app.disable("x-powered-by");

/*
|--------------------------------------------------------------------------
| Trust Proxy
|--------------------------------------------------------------------------
| Nginx/load balancer ke peeche real IP aur HTTPS detection ke liye.
*/

app.set("trust proxy", environment.app.trustProxyHops);

/*
|--------------------------------------------------------------------------
| Request ID
|--------------------------------------------------------------------------
*/

app.use(requestIdMiddleware);

/*
|--------------------------------------------------------------------------
| HTTP Request Logger
|--------------------------------------------------------------------------
| Yahan external logger instance pass nahi ki ja rahi.
| pino-http apna valid Pino logger khud create karega.
*/

app.use(
  pinoHttp({
    level: environment.logging.level,

    transport: environment.app.isDevelopment
      ? {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "yyyy-mm-dd HH:MM:ss",
            ignore: "pid,hostname"
          }
        }
      : undefined,

    genReqId(req, res) {
      const requestId = req.requestId;

      if (requestId) {
        res.setHeader("X-Request-Id", requestId);
      }

      return requestId;
    },

    customProps(req) {
      return {
        requestId: req.requestId || null,
        application: environment.app.name,
        environment: environment.app.nodeEnv
      };
    },

    customLogLevel(req, res, error) {
      if (error || res.statusCode >= 500) {
        return "error";
      }

      if (res.statusCode >= 400) {
        return "warn";
      }

      return "info";
    },

    customSuccessMessage(req, res) {
      return `${req.method} ${req.originalUrl} completed with ${res.statusCode}`;
    },

    customErrorMessage(req, res, error) {
      return `${req.method} ${req.originalUrl} failed: ${error.message}`;
    },

    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url,
          remoteAddress: req.remoteAddress,
          remotePort: req.remotePort
        };
      },

      res(res) {
        return {
          statusCode: res.statusCode
        };
      },

      err(error) {
        return {
          type: error.name,
          message: error.message,
          stack: error.stack
        };
      }
    },

    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "req.body.password",
        "req.body.password_hash",
        "req.body.current_password",
        "req.body.new_password",
        "req.body.confirm_password",
        "req.body.token",
        "req.body.refresh_token",
        "req.body.otp"
      ],
      censor: "[REDACTED]"
    }
  })
);

/*
|--------------------------------------------------------------------------
| Security Middlewares
|--------------------------------------------------------------------------
*/

app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin"
    }
  })
);

app.use(cors(corsOptions));

app.use(hpp());

/*
|--------------------------------------------------------------------------
| Request Parsing
|--------------------------------------------------------------------------
*/

app.use(
  express.json({
    limit: "2mb",
    strict: true
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "2mb"
  })
);

app.use(cookieParser());

/*
|--------------------------------------------------------------------------
| Response Compression
|--------------------------------------------------------------------------
*/

app.use(compression());

/*
|--------------------------------------------------------------------------
| Global Rate Limiter
|--------------------------------------------------------------------------
*/

app.use(globalRateLimiter);
app.use(activityLogMiddleware);

/*
|--------------------------------------------------------------------------
| Root Route
|--------------------------------------------------------------------------
*/

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message: `${environment.app.name} backend is running`,
    data: {
      api_prefix: environment.app.apiPrefix,
      environment: environment.app.nodeEnv,
      timestamp: new Date().toISOString()
    },
    meta: null
  });
});

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
*/

app.use(environment.app.apiPrefix, apiRoutes);

/*
|--------------------------------------------------------------------------
| Error Handling
|--------------------------------------------------------------------------
| Not-found middleware routes ke baad aur error middleware sab se akhir mein.
*/

app.use(notFoundMiddleware);
app.use(errorMiddleware);

module.exports = app;
