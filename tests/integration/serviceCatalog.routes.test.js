jest.mock("../../src/modules/service-catalog/repositories/service.repository", () => ({
  findPublic: jest.fn(), findById: jest.fn(), findAll: jest.fn(), findDuplicate: jest.fn(),
  create: jest.fn(), update: jest.fn(), remove: jest.fn()
}));
const request = require("supertest");
const repository = require("../../src/modules/service-catalog/repositories/service.repository");
const app = require("../../src/app");

describe("service catalog routes", () => {
  beforeEach(() => jest.clearAllMocks());
  test("lists active services publicly", async () => {
    repository.findPublic.mockResolvedValue([{ id: 1, service_key: "local", service_name: "Local", status: "active" }]);
    const response = await request(app).get("/api/v1/services");
    expect(response.status).toBe(200);
    expect(response.body.data.services).toHaveLength(1);
  });
  test("validates public service identifiers", async () => {
    const response = await request(app).get("/api/v1/services/invalid");
    expect(response.status).toBe(422);
  });
  test("protects admin service routes", async () => {
    const response = await request(app).get("/api/v1/admin/services");
    expect(response.status).toBe(401);
  });
});
