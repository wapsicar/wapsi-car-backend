"use strict";

const crypto = require("crypto");
const redis = require("../../config/redis");
const cacheService = require("../../services/cache.service");
const AppError = require("../../utils/AppError");

const normalizeLockTtl = (value = 10000) => {
  const ttl = Number(value);

  if (!Number.isSafeInteger(ttl) || ttl < 100 || ttl > 300000) {
    throw new RangeError("Lock TTL must be between 100 and 300000 milliseconds");
  }

  return ttl;
};

const buildLockKey = (...segments) => `lock:${cacheService.buildCacheKey(...segments)}`;

const acquire = async (key, ttlMilliseconds = 10000) => {
  const normalizedKey = buildLockKey(key);
  const token = crypto.randomUUID();
  const acquired = await redis.acquireLock(
    normalizedKey,
    token,
    normalizeLockTtl(ttlMilliseconds)
  );

  return acquired ? Object.freeze({ key: normalizedKey, token }) : null;
};

const release = async (lock) => {
  if (
    !lock ||
    typeof lock.key !== "string" ||
    typeof lock.token !== "string"
  ) {
    throw new TypeError("A valid lock handle is required");
  }

  return redis.releaseLock(lock.key, lock.token);
};

const withLock = async (
  key,
  callback,
  { ttlMilliseconds = 10000, unavailableStatusCode = 409 } = {}
) => {
  if (typeof callback !== "function") {
    throw new TypeError("Lock callback must be a function");
  }

  const lock = await acquire(key, ttlMilliseconds);

  if (!lock) {
    throw new AppError(
      "Resource is currently being modified. Please try again",
      unavailableStatusCode,
      "LOCK_NOT_ACQUIRED"
    );
  }

  let operationError = null;
  let releaseError = null;
  let result;

  try {
    result = await callback(lock);
  } catch (error) {
    operationError = error;
  }

  try {
    const released = await release(lock);

    if (!released) {
      releaseError = new AppError(
        "Distributed lock ownership was lost",
        409,
        "LOCK_OWNERSHIP_LOST"
      );
    }
  } catch (error) {
    releaseError = error;
  }

  if (operationError) {
    if (releaseError) {
      operationError.releaseLockError = releaseError;
    }

    throw operationError;
  }

  if (releaseError) {
    throw releaseError;
  }

  return result;
};

module.exports = {
  normalizeLockTtl,
  buildLockKey,
  acquire,
  release,
  withLock
};
