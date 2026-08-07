"use strict";

const database = require("../config/database");

const ISOLATION_LEVELS = Object.freeze({
  READ_UNCOMMITTED: "READ UNCOMMITTED",
  READ_COMMITTED: "READ COMMITTED",
  REPEATABLE_READ: "REPEATABLE READ",
  SERIALIZABLE: "SERIALIZABLE"
});

const RETRYABLE_ERROR_CODES = new Set([
  "ER_LOCK_DEADLOCK",
  "ER_LOCK_WAIT_TIMEOUT"
]);

const normalizeRetryCount = (value = 0) => {
  const count = Number(value);

  if (!Number.isSafeInteger(count) || count < 0 || count > 5) {
    throw new RangeError("Transaction retries must be between 0 and 5");
  }

  return count;
};

const runAttempt = async (callback, isolationLevel) => {
  const connection = await database.getPool().getConnection();
  let transactionStarted = false;

  try {
    if (isolationLevel) {
      if (!Object.values(ISOLATION_LEVELS).includes(isolationLevel)) {
        throw new TypeError("Unsupported transaction isolation level");
      }

      await connection.query(`SET TRANSACTION ISOLATION LEVEL ${isolationLevel}`);
    }

    await connection.beginTransaction();
    transactionStarted = true;

    const result = await callback(connection);
    await connection.commit();
    transactionStarted = false;

    return result;
  } catch (error) {
    if (transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        error.rollbackError = rollbackError;
      }
    }

    throw error;
  } finally {
    connection.release();
  }
};

const runInTransaction = async (
  callback,
  { isolationLevel = null, retries = 0 } = {}
) => {
  if (typeof callback !== "function") {
    throw new TypeError("Transaction callback must be a function");
  }

  const maxRetries = normalizeRetryCount(retries);

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await runAttempt(callback, isolationLevel);
    } catch (error) {
      if (attempt >= maxRetries || !RETRYABLE_ERROR_CODES.has(error.code)) {
        throw error;
      }
    }
  }
};

module.exports = {
  ISOLATION_LEVELS,
  RETRYABLE_ERROR_CODES,
  runInTransaction
};
