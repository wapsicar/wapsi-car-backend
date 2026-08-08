const { randomUUID } = require("crypto");

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

const requestIdMiddleware = (req, res, next) => {
  const incomingRequestId = req.headers["x-request-id"];

  const normalizedRequestId =
    typeof incomingRequestId === "string"
      ? incomingRequestId.trim()
      : "";

  req.requestId =
    REQUEST_ID_PATTERN.test(normalizedRequestId)
      ? normalizedRequestId
      : randomUUID();

  res.setHeader("X-Request-Id", req.requestId);

  next();
};

module.exports = requestIdMiddleware;
