jest.mock("../../../src/config/database", () => ({
  getPool: jest.fn()
}));

const {
  normalizeSelectSql,
  paginateQuery
} = require("../../../src/repositories/shared/pagination.repository");

describe("pagination repository", () => {
  test("rejects mutation and multi-statement SQL", () => {
    expect(() => normalizeSelectSql("DELETE FROM users", "Query"))
      .toThrow("SELECT statement");
    expect(() => normalizeSelectSql("SELECT * FROM users; DROP TABLE users", "Query"))
      .toThrow("SELECT statement");
  });

  test("executes bounded data and count queries", async () => {
    const executor = {
      execute: jest.fn()
        .mockResolvedValueOnce([[{ id: 2 }]])
        .mockResolvedValueOnce([[{ total: 21 }]])
    };

    await expect(paginateQuery({
      dataSql: "SELECT id FROM users WHERE status = ?",
      countSql: "SELECT COUNT(*) AS total FROM users WHERE status = ?",
      params: ["active"],
      page: 2,
      limit: 10,
      executor
    })).resolves.toEqual({
      data: [{ id: 2 }],
      pagination: {
        page: 2,
        limit: 10,
        total: 21,
        totalPages: 3
      }
    });

    expect(executor.execute).toHaveBeenNthCalledWith(
      1,
      "SELECT id FROM users WHERE status = ? LIMIT ? OFFSET ?",
      ["active", 10, 10]
    );
  });
});
