const request = require("supertest"); const app = require("../../src/app");
describe("driver management routes", () => { test.each(["/api/v1/vendor/drivers", "/api/v1/admin/drivers"])("protects %s", async (path) => { const response = await request(app).get(path); expect(response.status).toBe(401); expect(response.body.error_code).toBe("TOKEN_REQUIRED"); }); });
