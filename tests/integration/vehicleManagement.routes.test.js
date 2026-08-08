const request = require("supertest");
const app = require("../../src/app");
describe("vehicle management routes", () => {
  test.each(["/api/v1/vendor/vehicles", "/api/v1/admin/vehicles"]) ("protects %s", async (path) => {
    const response = await request(app).get(path);
    expect(response.status).toBe(401);
    expect(response.body.error_code).toBe("TOKEN_REQUIRED");
  });
});
