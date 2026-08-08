jest.mock("../../../src/config/redis", () => ({
  acquireLock: jest.fn(),
  releaseLock: jest.fn()
}));

const redis = require("../../../src/config/redis");
const lockRepository = require("../../../src/repositories/shared/lock.repository");

describe("distributed lock repository", () => {
  beforeEach(() => jest.clearAllMocks());

  test("uses an opaque ownership token and releases after success", async () => {
    redis.acquireLock.mockResolvedValue(true);
    redis.releaseLock.mockResolvedValue(true);

    await expect(lockRepository.withLock("booking-1", async (lock) => lock.key))
      .resolves.toBe("lock:booking-1");
    const [, token, ttl] = redis.acquireLock.mock.calls[0];
    expect(token).toMatch(/^[0-9a-f-]{36}$/);
    expect(ttl).toBe(10000);
    expect(redis.releaseLock).toHaveBeenCalledWith("lock:booking-1", token);
  });

  test("returns a conflict when the lock cannot be acquired", async () => {
    redis.acquireLock.mockResolvedValue(false);

    await expect(lockRepository.withLock("booking-1", jest.fn()))
      .rejects.toMatchObject({ statusCode: 409, errorCode: "LOCK_NOT_ACQUIRED" });
  });

  test("does not mask callback errors when release also fails", async () => {
    const operationError = new Error("operation failed");
    const releaseError = new Error("redis failed");
    redis.acquireLock.mockResolvedValue(true);
    redis.releaseLock.mockRejectedValue(releaseError);

    await expect(lockRepository.withLock("booking-1", async () => {
      throw operationError;
    })).rejects.toBe(operationError);
    expect(operationError.releaseLockError).toBe(releaseError);
  });
});
