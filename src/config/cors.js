const environment = require("./environment");

const isOriginAllowed = (origin) => {
  if (!origin) {
    return true;
  }

  if (environment.cors.origins.includes("*")) {
    return true;
  }

  return environment.cors.origins.includes(origin);
};

const corsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }

    return callback(
      new Error(`CORS blocked for origin: ${origin}`)
    );
  },

  credentials: true,

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS"
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Request-Id"
  ],

  exposedHeaders: [
    "X-Request-Id"
  ],

  optionsSuccessStatus: 204
};

module.exports = corsOptions;