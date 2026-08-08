jest.mock("../../src/modules/vendors/repositories/vendor.repository", () => ({
  findById: jest.fn(), findAll: jest.fn(), findDuplicate: jest.fn(), create: jest.fn(),
  createWallet: jest.fn(), update: jest.fn(), approve: jest.fn(), softDelete: jest.fn(), updatePasswordHash: jest.fn()
}));
jest.mock("../../src/modules/vendors/repositories/vendorServices.repository", () => ({ findAll: jest.fn(), replace: jest.fn() }));
jest.mock("../../src/modules/vendors/repositories/vendorCities.repository", () => ({ findAll: jest.fn(), replace: jest.fn() }));
jest.mock("../../src/modules/vendors/repositories/vendorVehicleTypes.repository", () => ({ findAll: jest.fn(), replace: jest.fn() }));

const request = require("supertest");
const repository = require("../../src/modules/vendors/repositories/vendor.repository");
const { generateAccessToken } = require("../../src/services/jwt.service");
const app = require("../../src/app");

describe("vendor management routes", () => {
  beforeEach(() => jest.clearAllMocks());

  test.each([
    "/api/v1/vendor/profile", "/api/v1/vendor/services", "/api/v1/vendor/cities",
    "/api/v1/vendor/vehicle-types", "/api/v1/admin/vendors"
  ])("protects %s", async (path) => {
    const response = await request(app).get(path);
    expect(response.status).toBe(401);
    expect(response.body.error_code).toBe("TOKEN_REQUIRED");
  });

  test("returns the authenticated vendor profile", async () => {
    repository.findById.mockResolvedValue({ id: 6, vendor_name: "Road Travel", status: "active" });
    const token = generateAccessToken({ id: 6, userType: "vendor", role: "vendor" });
    const response = await request(app).get("/api/v1/vendor/profile").set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.data.vendor).toMatchObject({ id: 6, vendor_name: "Road Travel" });
  });
});
