const path = require("path");
const dotenv = require("dotenv");

const envPath = path.resolve(process.cwd(), ".env");

dotenv.config({
  path: envPath,
});

const getRequiredEnv = (key) => {
  const value = process.env[key];

  if (value === undefined || value === null || value === "") {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
};

const getOptionalEnv = (key, defaultValue = "") => {
  const value = process.env[key];

  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }

  return value;
};

const getNumberEnv = (key, defaultValue) => {
  const value = process.env[key];

  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }

  const parsedValue = Number(value);

  if (Number.isNaN(parsedValue)) {
    throw new Error(
      `Environment variable ${key} must be a valid number`
    );
  }

  return parsedValue;
};

const getBooleanEnv = (key, defaultValue = false) => {
  const value = process.env[key];

  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }

  return ["true", "1", "yes", "on"].includes(
    String(value).toLowerCase()
  );
};

const environment = {
  app: {
    name: getOptionalEnv("APP_NAME", "Wapsi Car"),
    nodeEnv: getOptionalEnv("NODE_ENV", "development"),
    port: getNumberEnv("PORT", 5000),
    apiPrefix: getOptionalEnv("API_PREFIX", "/api/v1"),
    trustProxyHops: getNumberEnv("TRUST_PROXY_HOPS", getOptionalEnv("NODE_ENV", "development") === "production" ? 1 : 0),
    isDevelopment:
      getOptionalEnv("NODE_ENV", "development") === "development",
    isProduction:
      getOptionalEnv("NODE_ENV", "development") === "production",
    isTest:
      getOptionalEnv("NODE_ENV", "development") === "test",
  },

  database: {
    host: getRequiredEnv("DB_HOST"),
    port: getNumberEnv("DB_PORT", 3306),
    name: getRequiredEnv("DB_NAME"),
    user: getRequiredEnv("DB_USER"),
    password: getOptionalEnv("DB_PASSWORD", ""),
    connectionLimit: getNumberEnv("DB_CONNECTION_LIMIT", 20),
    queueLimit: getNumberEnv("DB_QUEUE_LIMIT", 0),
    waitForConnections: getBooleanEnv(
      "DB_WAIT_FOR_CONNECTIONS",
      true
    ),
    connectTimeout: getNumberEnv(
      "DB_CONNECT_TIMEOUT",
      10000
    ),
  },

  jwt: {
    accessSecret: getRequiredEnv("JWT_SECRET"),
    accessExpiresIn: getOptionalEnv(
      "JWT_EXPIRES_IN",
      "7d"
    ),
    refreshSecret: getRequiredEnv(
      "REFRESH_TOKEN_SECRET"
    ),
    refreshExpiresIn: getOptionalEnv(
      "REFRESH_TOKEN_EXPIRES_IN",
      "30d"
    ),
  },

  redis: {
    host: getOptionalEnv("REDIS_HOST", "127.0.0.1"),
    port: getNumberEnv("REDIS_PORT", 6379),
    password: getOptionalEnv("REDIS_PASSWORD", ""),
    db: getNumberEnv("REDIS_DB", 0),
    keyPrefix: getOptionalEnv(
      "REDIS_KEY_PREFIX",
      "wapsicar:"
    ),
  },

  socket: {
    corsOrigin: getOptionalEnv(
      "SOCKET_CORS_ORIGIN",
      "*"
    ),
  },

  cors: {
    origins: getOptionalEnv("CORS_ORIGINS", "*")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  },

  upload: {
    driver: getOptionalEnv(
      "UPLOAD_DRIVER",
      "local"
    ),
    path: getOptionalEnv(
      "UPLOAD_PATH",
      "uploads"
    ),
    maxFileSizeMb: getNumberEnv(
      "UPLOAD_MAX_FILE_SIZE_MB",
      10
    ),
  },

  firebase: {
    projectId: getOptionalEnv(
      "FIREBASE_PROJECT_ID",
      ""
    ),
    clientEmail: getOptionalEnv(
      "FIREBASE_CLIENT_EMAIL",
      ""
    ),
    privateKey: getOptionalEnv(
      "FIREBASE_PRIVATE_KEY",
      ""
    ).replace(/\\n/g, "\n"),
  },

  sms: {
    provider: getOptionalEnv("SMS_PROVIDER", ""),
    apiUrl: getOptionalEnv("SMS_API_URL", ""),
    apiKey: getOptionalEnv("SMS_API_KEY", ""),
    senderId: getOptionalEnv("SMS_SENDER_ID", ""),
  },

  email: {
    host: getOptionalEnv("SMTP_HOST", ""),
    port: getNumberEnv("SMTP_PORT", 587),
    secure: getBooleanEnv("SMTP_SECURE", false),
    user: getOptionalEnv("SMTP_USER", ""),
    password: getOptionalEnv("SMTP_PASS", ""),
    from: getOptionalEnv("SMTP_FROM", ""),
  },

  storage: {
    accessKeyId: getOptionalEnv(
      "AWS_ACCESS_KEY_ID",
      ""
    ),
    secretAccessKey: getOptionalEnv(
      "AWS_SECRET_ACCESS_KEY",
      ""
    ),
    region: getOptionalEnv("AWS_REGION", ""),
    bucket: getOptionalEnv("AWS_BUCKET", ""),
    endpoint: getOptionalEnv(
      "STORAGE_ENDPOINT",
      ""
    ),
  },

  logging: {
    level: getOptionalEnv(
      "LOG_LEVEL",
      "debug"
    ),
  },

  rateLimit: {
    windowMs: getNumberEnv(
      "RATE_LIMIT_WINDOW_MS",
      900000
    ),
    maxRequests: getNumberEnv(
      "RATE_LIMIT_MAX_REQUESTS",
      300
    ),
  },
};

if (!environment.app.apiPrefix.startsWith("/")) {
  throw new Error("API_PREFIX must start with /");
}
if (!Number.isInteger(environment.app.trustProxyHops) || environment.app.trustProxyHops < 0) {
  throw new Error("TRUST_PROXY_HOPS must be a non-negative integer");
}

if (environment.app.isProduction) {
  if (environment.jwt.accessSecret.length < 32 || environment.jwt.refreshSecret.length < 32) {
    throw new Error("JWT secrets must contain at least 32 characters in production");
  }
  if (environment.jwt.accessSecret === environment.jwt.refreshSecret) {
    throw new Error("JWT_SECRET and REFRESH_TOKEN_SECRET must be different in production");
  }
  if (environment.cors.origins.includes("*") || environment.socket.corsOrigin.split(",").map((origin) => origin.trim()).includes("*")) {
    throw new Error("Wildcard HTTP or Socket.IO CORS origins are not allowed in production");
  }
  if (!environment.sms.apiUrl || !environment.sms.apiKey || !environment.sms.senderId) {
    throw new Error("SMS_API_URL, SMS_API_KEY, and SMS_SENDER_ID are required in production");
  }
}

module.exports = environment;
