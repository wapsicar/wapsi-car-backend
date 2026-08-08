const notFoundMiddleware = require("../../../src/middlewares/notFound.middleware");

describe("notFoundMiddleware", () => {
  test("creates a consistent operational 404 error", () => {
    const next = jest.fn();

    notFoundMiddleware(
      { method: "GET", originalUrl: "/missing" },
      {},
      next
    );

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Route not found: GET /missing",
        statusCode: 404,
        errorCode: "ROUTE_NOT_FOUND",
        isOperational: true
      })
    );
  });
});
