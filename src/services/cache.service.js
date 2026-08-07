"use strict";

const crypto = require("crypto");
const redis = require("../config/redis");

const DEFAULT_TTL_SECONDS = 300;
const MAX_TTL_SECONDS = 30 * 24 * 60 * 60;
const KEY_SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;

const normalizeTtl = (value = DEFAULT_TTL_SECONDS) => {
  const ttl = Number(value);

  if (!Number.isSafeInteger(ttl) || ttl <= 0 || ttl > MAX_TTL_SECONDS) {
    throw new RangeError(`Cache TTL must be between 1 and ${MAX_TTL_SECONDS} seconds`);
  }

  return ttl;
};

const normalizeKeySegment = (value) => {
  const segment = String(value ?? "").trim();

  if (!segment || segment.length > 128 || !KEY_SEGMENT_PATTERN.test(segment)) {
    throw new TypeError("Cache key segment is invalid");
  }

  return segment;
};

const buildCacheKey = (...segments) => {
  const flattened = segments.flat();

  if (flattened.length === 0) {
    throw new TypeError("At least one cache key segment is required");
  }

  return flattened.map(normalizeKeySegment).join(":");
};

const get = (key) => redis.getCache(buildCacheKey(key));

const set = (key, value, ttlSeconds = DEFAULT_TTL_SECONDS) => {
  if (value === undefined) {
    throw new TypeError("Undefined values cannot be cached");
  }

  return redis.setCache(buildCacheKey(key), value, normalizeTtl(ttlSeconds));
};

const remove = (...keys) => redis.deleteCache(
  keys.flat().map((key) => buildCacheKey(key))
);

const removeByNamespace = (namespace) => redis.deleteCacheByPattern(
  `${normalizeKeySegment(namespace)}:*`
);

const remember = async (
  key,
  ttlSeconds,
  loader,
  { cacheNull = false, lockTtlMilliseconds = 10000 } = {}
) => {
  if (typeof loader !== "function") {
    throw new TypeError("Cache loader must be a function");
  }

  const normalizedKey = buildCacheKey(key);
  const cached = await redis.getCache(normalizedKey);

  if (cached !== null) {
    return cached;
  }

  const lockKey = `${normalizedKey}:load-lock`;
  const lockValue = crypto.randomUUID();
  const normalizedLockTtl = Number(lockTtlMilliseconds);

  if (
    !Number.isSafeInteger(normalizedLockTtl) ||
    normalizedLockTtl < 100 ||
    normalizedLockTtl > 60000
  ) {
    throw new RangeError("Cache lock TTL must be between 100 and 60000 milliseconds");
  }

  const acquired = await redis.acquireLock(lockKey, lockValue, normalizedLockTtl);
  let operationError = null;
  let releaseError = null;
  let result;
  let loaded = false;

  try {
    if (!acquired) {
      const secondRead = await redis.getCache(normalizedKey);

      if (secondRead !== null) {
        result = secondRead;
      } else {
        loaded = true;
        result = await loader();
      }
    } else {
      loaded = true;
      result = await loader();
    }

    if (loaded && ((result !== null && result !== undefined) || cacheNull)) {
      await redis.setCache(normalizedKey, result ?? null, normalizeTtl(ttlSeconds));
    }
  } catch (error) {
    operationError = error;
  } finally {
    if (acquired) {
      try {
        await redis.releaseLock(lockKey, lockValue);
      } catch (error) {
        releaseError = error;
      }
    }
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
  DEFAULT_TTL_SECONDS,
  MAX_TTL_SECONDS,
  normalizeTtl,
  buildCacheKey,
  get,
  set,
  remove,
  removeByNamespace,
  remember
};
