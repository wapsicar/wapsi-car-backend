jest.mock("../../../src/queues/activityLog.queue", () => ({ enqueueActivityLog: jest.fn().mockResolvedValue({ id: "1" }) }));
const { EventEmitter } = require("events");
const enqueue = require("../../../src/queues/activityLog.queue").enqueueActivityLog;
const middleware = require("../../../src/middlewares/activityLog.middleware");

beforeEach(() => jest.clearAllMocks());
test("queues metadata for completed mutation requests", async () => {
  const req = { method: "PATCH", path: "/users/2", originalUrl: "/users/2?secret=x", ip: "127.0.0.1", requestId: "req-1", auth: { accountType: "admin", id: 8 }, get: jest.fn(() => "agent") };
  const res = Object.assign(new EventEmitter(), { statusCode: 204 }); const next = jest.fn();
  middleware(req, res, next); res.emit("finish"); await new Promise(setImmediate);
  expect(next).toHaveBeenCalled(); expect(enqueue).toHaveBeenCalledWith(expect.objectContaining({ actorType: "admin", actorId: 8, endpoint: "/users/2", statusCode: 204, requestId: "req-1" }));
});
test("does not audit read requests", () => { const next = jest.fn(); middleware({ method: "GET" }, {}, next); expect(next).toHaveBeenCalled(); expect(enqueue).not.toHaveBeenCalled(); });
