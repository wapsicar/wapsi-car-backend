jest.mock("../../src/modules/admins/repositories/admin.repository", () => ({
  findAll: jest.fn(), findById: jest.fn(), findDuplicate: jest.fn(), create: jest.fn(), update: jest.fn(), softDelete: jest.fn()
}));
const request = require("supertest");
const repository = require("../../src/modules/admins/repositories/admin.repository");
const { generateAccessToken } = require("../../src/services/jwt.service");
const app = require("../../src/app");
describe("admin management routes", () => {
  beforeEach(() => jest.clearAllMocks());
  test.each(["/api/v1/admin/admins", "/api/v1/admin/admins/profile"])("protects %s", async (path) => {
    const response = await request(app).get(path);
    expect(response.status).toBe(401);
    expect(response.body.error_code).toBe("TOKEN_REQUIRED");
  });
  test("normalizes authenticated list pagination", async () => {
    repository.findAll.mockResolvedValue({ rows: [], total: 0, page: 2, limit: 5 });
    const token = generateAccessToken({ id: 1, userType: "admin", role: "super_admin" });
    const response = await request(app)
      .get("/api/v1/admin/admins?page=2&limit=5")
      .set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(repository.findAll).toHaveBeenCalledWith(expect.objectContaining({ page: 2, limit: 5 }));
  });
});
