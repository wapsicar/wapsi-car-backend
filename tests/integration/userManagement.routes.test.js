jest.mock("../../src/modules/users/repositories/user.repository", () => ({
  findById: jest.fn(), findAll: jest.fn(), findDuplicate: jest.fn(), update: jest.fn(), softDelete: jest.fn()
}));
jest.mock("../../src/modules/users/repositories/userAddress.repository", () => ({
  findAll: jest.fn(), findById: jest.fn(), clearDefault: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn(), count: jest.fn(), lockAndCount: jest.fn(), setFallbackDefault: jest.fn()
}));
const request = require("supertest");
const users = require("../../src/modules/users/repositories/user.repository");
const addresses = require("../../src/modules/users/repositories/userAddress.repository");
const { generateAccessToken } = require("../../src/services/jwt.service");
const app = require("../../src/app");
describe("user management routes", () => {
  beforeEach(() => jest.clearAllMocks());
  test.each(["/api/v1/user/profile", "/api/v1/user/addresses", "/api/v1/admin/users"])("protects %s", async (path) => {
    const response = await request(app).get(path);
    expect(response.status).toBe(401);
  });
  test.each(["hourly-rental", "airport", "city-to-city"])("mounts and protects the %s booking creator", async (bookingType) => {
    const response = await request(app).post(`/api/v1/user/bookings/${bookingType}`).send({});
    expect(response.status).toBe(401);
    expect(response.body.error_code).toBe("TOKEN_REQUIRED");
  });
  test("returns an authenticated user's own profile", async () => {
    users.findById.mockResolvedValue({ id: 4, full_name: "Rider" });
    addresses.findAll.mockResolvedValue([]);
    const token = generateAccessToken({ id: 4, userType: "user" });
    const response = await request(app).get("/api/v1/user/profile").set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.data.user.id).toBe(4);
    expect(users.findById).toHaveBeenCalledWith("4");
  });
});
