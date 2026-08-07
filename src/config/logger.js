const { pino } = require("pino");
const environment = require("./environment");

const loggerOptions = {
  level: environment.logging.level,

  base: {
    app: environment.app.name,
    environment: environment.app.nodeEnv
  },

  timestamp: pino.stdTimeFunctions.isoTime,

  redact: {
    paths: [
      "password",
      "password_hash",
      "current_password",
      "new_password",
      "confirm_password",
      "token",
      "refresh_token",
      "authorization",
      "otp"
    ],
    censor: "[REDACTED]"
  }
};

let logger;

if (environment.app.isDevelopment) {
  const transport = pino.transport({
    target: "pino-pretty",
    options: {
      colorize: true,
      translateTime: "yyyy-mm-dd HH:MM:ss",
      ignore: "pid,hostname",
      singleLine: false
    }
  });

  logger = pino(loggerOptions, transport);
} else {
  logger = pino(loggerOptions);
}

module.exports = logger;