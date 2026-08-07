const requestIdMiddleware = require("../../../src/middlewares/requestId.middleware");

const runMiddleware = (incomingRequestId) => {
  const req = {
    headers: incomingRequestId === undefined
      ? {}
      : { "x-request-id": incomingRequestId }
  };
  const res = { setHeader: jest.fn() };
  const next = jest.fn();

  requestIdMiddleware(req, res, next);

  return { req, res, next };
};

describe("requestIdMiddleware", () => {
  test("preserves a safe caller-provided request id", () => {
    const { req, res, next } = runMiddleware(" api-request_123 ");

    expect(req.requestId).toBe("api-request_123");
    expect(res.setHeader).toHaveBeenCalledWith("X-Request-Id", "api-request_123");
    expect(next).toHaveBeenCalledTimes(1);
  });

  test.each([
    "contains spaces",
    "line\nbreak",
    "a".repeat(129),
    ""
  ])("replaces an unsafe request id: %p", (requestId) => {
    const { req, res } = runMiddleware(requestId);

    expect(req.requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
    expect(res.setHeader).toHaveBeenCalledWith("X-Request-Id", req.requestId);
  });
});
