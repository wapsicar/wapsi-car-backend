jest.mock("../../../src/config/redis", () => ({
  getCache: jest.fn(),
  setCache: jest.fn(),
  deleteCache: jest.fn(),
  deleteCacheByPattern: jest.fn(),
  acquireLock: jest.fn(),
  releaseLock: jest.fn()
}));

const redis = require("../../../src/config/redis");
const cache = require("../../../src/services/cache.service");

describe("cache service", () => {
  beforeEach(() => jest.clearAllMocks());

  test("builds bounded safe cache keys", () => {
    expect(cache.buildCacheKey("vendors", 12, "profile")).toBe("vendors:12:profile");
    expect(() => cache.buildCacheKey("vendors", "*"))
      .toThrow("Cache key segment is invalid");
  });

  test("rejects invalid TTLs and undefined values", () => {
    expect(() => cache.normalizeTtl(0)).toThrow(RangeError);
    expect(() => cache.set("key", undefined)).toThrow(TypeError);
  });

  test("returns a cache hit without invoking the loader", async () => {
    redis.getCache.mockResolvedValue({ id: 1 });
    const loader = jest.fn();

    await expect(cache.remember("vendor-1", 60, loader)).resolves.toEqual({ id: 1 });
    expect(loader).not.toHaveBeenCalled();
  });

  test("loads, stores, and releases an acquired stampede lock", async () => {
    redis.getCache.mockResolvedValue(null);
    redis.acquireLock.mockResolvedValue(true);
    redis.setCache.mockResolvedValue(true);
    redis.releaseLock.mockResolvedValue(true);

    await expect(cache.remember("vendor-1", 60, async () => ({ id: 1 })))
      .resolves.toEqual({ id: 1 });
    expect(redis.setCache).toHaveBeenCalledWith("vendor-1", { id: 1 }, 60);
    expect(redis.releaseLock).toHaveBeenCalledTimes(1);
  });

  test("preserves loader failures when releasing the lock also fails", async () => {
    const loaderError = new Error("loader failed");
    const releaseError = new Error("unlock failed");
    redis.getCache.mockResolvedValue(null);
    redis.acquireLock.mockResolvedValue(true);
    redis.releaseLock.mockRejectedValue(releaseError);

    await expect(cache.remember("vendor-1", 60, async () => {
      throw loaderError;
    })).rejects.toBe(loaderError);
    expect(loaderError.releaseLockError).toBe(releaseError);
  });

  test("uses a second-read value when another worker fills the cache", async () => {
    redis.getCache
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 2 });
    redis.acquireLock.mockResolvedValue(false);
    const loader = jest.fn();

    await expect(cache.remember("vendor-2", 60, loader))
      .resolves.toEqual({ id: 2 });
    expect(loader).not.toHaveBeenCalled();
    expect(redis.setCache).not.toHaveBeenCalled();
    expect(redis.releaseLock).not.toHaveBeenCalled();
  });
});
