"use strict";
const request = require("supertest");
const app = require("../../src/app");
const { generateAccessToken } = require("../../src/services/jwt.service");

const restrictedAdminToken = generateAccessToken({ id: 999999, userType: "admin", role: "operations_admin", permissions: [] });
const vendorToken = generateAccessToken({ id: 999999, userType: "vendor", role: "vendor", permissions: [] });

describe("admin operations RBAC", () => {
  test.each([
    ["get", "/api/v1/admin/bookings"],
    ["get", "/api/v1/admin/wallets"],
    ["post", "/api/v1/admin/bookings/1/assign"]
  ])("requires authentication for %s %s", async (method, path) => {
    const response = await request(app)[method](path).send({});
    expect(response.status).toBe(401);
    expect(response.body.error_code).toBe("TOKEN_REQUIRED");
  });

  test.each([
    ["get", "/api/v1/admin/bookings"],
    ["get", "/api/v1/admin/wallets"],
    ["post", "/api/v1/admin/bookings/1/assign"]
  ])("requires module permission for %s %s", async (method, path) => {
    const response = await request(app)[method](path).set("Authorization", `Bearer ${restrictedAdminToken}`).send({});
    expect(response.status).toBe(403);
    expect(response.body.error_code).toBe("PERMISSION_DENIED");
  });

  test("rejects a valid token from another account realm", async () => {
    const response = await request(app).get("/api/v1/admin/bookings").set("Authorization", `Bearer ${vendorToken}`);
    expect(response.status).toBe(403);
    expect(response.body.error_code).toBe("FORBIDDEN");
  });
});
