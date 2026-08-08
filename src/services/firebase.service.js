"use strict";

const firebase = require("../config/firebase");
const logger = require("../config/logger");
const AppError = require("../utils/AppError");

const MAX_MULTICAST_TOKENS = 500;
const MAX_DATA_BYTES = 4096;

const normalizeToken = (value) => {
  if (typeof value !== "string") {
    throw new AppError("Push token is required", 422, "INVALID_PUSH_TOKEN");
  }

  const token = value.trim();

  if (!token || token.length > 4096 || /\s/.test(token)) {
    throw new AppError("Push token is invalid", 422, "INVALID_PUSH_TOKEN");
  }

  return token;
};

const normalizeText = (value, fieldName, maxLength) => {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(`${fieldName} is required`, 422, "INVALID_PUSH_PAYLOAD");
  }

  const normalized = value.trim();

  if (normalized.length > maxLength) {
    throw new AppError(
      `${fieldName} must not exceed ${maxLength} characters`,
      422,
      "INVALID_PUSH_PAYLOAD"
    );
  }

  return normalized;
};

const normalizeData = (data = {}) => {
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw new AppError("Push data must be an object", 422, "INVALID_PUSH_PAYLOAD");
  }

  const entries = Object.entries(data);

  if (entries.length > 50) {
    throw new AppError("Push data contains too many fields", 422, "INVALID_PUSH_PAYLOAD");
  }

  const normalized = Object.fromEntries(entries.map(([key, value]) => {
    if (!/^[A-Za-z0-9_.-]{1,128}$/.test(key)) {
      throw new AppError("Push data key is invalid", 422, "INVALID_PUSH_PAYLOAD");
    }

    let serialized;

    try {
      serialized = typeof value === "string" ? value : JSON.stringify(value);
    } catch {
      throw new AppError("Push data value is invalid", 422, "INVALID_PUSH_PAYLOAD");
    }

    if (serialized === undefined) {
      throw new AppError("Push data value is invalid", 422, "INVALID_PUSH_PAYLOAD");
    }

    return [key, serialized];
  }));

  if (Buffer.byteLength(JSON.stringify(normalized), "utf8") > MAX_DATA_BYTES) {
    throw new AppError("Push data is too large", 422, "INVALID_PUSH_PAYLOAD");
  }

  return normalized;
};

const normalizeImageUrl = (value) => {
  const normalized = normalizeText(value, "Push image URL", 2048);

  try {
    const url = new URL(normalized);

    if (url.protocol !== "https:" || url.username || url.password) {
      throw new Error("unsafe URL");
    }

    return url.toString();
  } catch {
    throw new AppError(
      "Push image URL must be a valid HTTPS URL",
      422,
      "INVALID_PUSH_PAYLOAD"
    );
  }
};

const getMessaging = () => {
  const messaging = firebase.getFirebaseMessaging();

  if (!messaging) {
    throw new AppError(
      "Push notification service is not configured",
      503,
      "PUSH_SERVICE_UNAVAILABLE"
    );
  }

  return messaging;
};

const buildMessage = ({ title, body, data, imageUrl }) => ({
  notification: {
    title: normalizeText(title, "Push title", 200),
    body: normalizeText(body, "Push body", 1000),
    ...(imageUrl ? { imageUrl: normalizeImageUrl(imageUrl) } : {})
  },
  data: normalizeData(data),
  android: {
    priority: "high"
  },
  apns: {
    payload: {
      aps: {
        sound: "default"
      }
    }
  }
});

const normalizeProviderError = (error) => {
  logger.error({
    code: error.code || null,
    message: error.message
  }, "Firebase push delivery failed");

  const normalized = new AppError(
    "Push notification delivery failed",
    502,
    "PUSH_DELIVERY_FAILED"
  );
  normalized.providerCode = error.code || null;
  return normalized;
};

const sendToToken = async ({ token, ...payload }) => {
  try {
    return await getMessaging().send({
      ...buildMessage(payload),
      token: normalizeToken(token)
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw normalizeProviderError(error);
  }
};

const sendToTokens = async ({ tokens, ...payload }) => {
  if (!Array.isArray(tokens) || tokens.length === 0 || tokens.length > MAX_MULTICAST_TOKENS) {
    throw new AppError(
      `Push token count must be between 1 and ${MAX_MULTICAST_TOKENS}`,
      422,
      "INVALID_PUSH_TOKEN_COUNT"
    );
  }

  const normalizedTokens = [...new Set(tokens.map(normalizeToken))];

  try {
    const response = await getMessaging().sendEachForMulticast({
      ...buildMessage(payload),
      tokens: normalizedTokens
    });

    return {
      successCount: response.successCount,
      failureCount: response.failureCount,
      responses: response.responses
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw normalizeProviderError(error);
  }
};

module.exports = {
  MAX_MULTICAST_TOKENS,
  MAX_DATA_BYTES,
  normalizeToken,
  normalizeData,
  normalizeImageUrl,
  buildMessage,
  sendToToken,
  sendToTokens
};
