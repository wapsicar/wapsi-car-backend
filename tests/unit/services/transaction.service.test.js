const mockConnection = {
  query: jest.fn(),
  beginTransaction: jest.fn(),
  commit: jest.fn(),
  rollback: jest.fn(),
  release: jest.fn()
};

jest.mock("../../../src/config/database", () => ({
  getPool: jest.fn(() => ({
    getConnection: jest.fn(async () => mockConnection)
  }))
}));

const {
  ISOLATION_LEVELS,
  runInTransaction
} = require("../../../src/services/transaction.service");

describe("transaction service", () => {
  beforeEach(() => {
    for (const mock of Object.values(mockConnection)) {
      mock.mockReset();
    }
  });

  test("commits successful work and always releases the connection", async () => {
    const callback = jest.fn(async () => "done");

    await expect(runInTransaction(callback, {
      isolationLevel: ISOLATION_LEVELS.SERIALIZABLE
    })).resolves.toBe("done");

    expect(mockConnection.query).toHaveBeenCalledWith(
      "SET TRANSACTION ISOLATION LEVEL SERIALIZABLE"
    );
    expect(mockConnection.beginTransaction).toHaveBeenCalledTimes(1);
    expect(mockConnection.commit).toHaveBeenCalledTimes(1);
    expect(mockConnection.rollback).not.toHaveBeenCalled();
    expect(mockConnection.release).toHaveBeenCalledTimes(1);
  });

  test("rolls back failed work without masking the original error", async () => {
    const original = Object.assign(new Error("failed"), { code: "ER_BAD_NULL_ERROR" });
    const rollbackError = new Error("rollback failed");
    mockConnection.rollback.mockRejectedValue(rollbackError);

    await expect(runInTransaction(async () => {
      throw original;
    })).rejects.toBe(original);
    expect(original.rollbackError).toBe(rollbackError);
    expect(mockConnection.release).toHaveBeenCalledTimes(1);
  });

  test("retries deadlocks with a fresh transaction", async () => {
    const deadlock = Object.assign(new Error("deadlock"), {
      code: "ER_LOCK_DEADLOCK"
    });
    const callback = jest.fn()
      .mockRejectedValueOnce(deadlock)
      .mockResolvedValueOnce("ok");

    await expect(runInTransaction(callback, { retries: 1 })).resolves.toBe("ok");
    expect(callback).toHaveBeenCalledTimes(2);
    expect(mockConnection.release).toHaveBeenCalledTimes(2);
  });
});
