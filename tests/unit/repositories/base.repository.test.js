jest.mock("../../../src/config/database", () => ({
  getPool: jest.fn(),
  transaction: jest.fn()
}));

const BaseRepository = require("../../../src/core/repositories/BaseRepository");

describe("BaseRepository helpers", () => {
  const repository = new BaseRepository({ execute: jest.fn() });

  test("normalizes pagination to positive bounded integers", () => {
    expect(repository.paginate({ page: 2.5, limit: 1000, maxLimit: 50 }))
      .toEqual({ page: 1, limit: 50, offset: 0 });
  });

  test("builds ORDER BY only from a non-empty safe allowlist", () => {
    expect(repository.buildOrderBy("created_at", ["id", "created_at"], "desc"))
      .toBe("created_at DESC");
    expect(repository.buildOrderBy("password_hash", ["id"], "desc"))
      .toBe("id DESC");
    expect(() => repository.buildOrderBy("id", []))
      .toThrow("safe ORDER BY field");
    expect(() => repository.buildOrderBy("id", ["id; DROP TABLE users"]))
      .toThrow("safe ORDER BY field");
  });
});
