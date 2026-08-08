jest.mock("../../src/modules/airports/repositories/airport.repository", () => ({
  findPublic: jest.fn(), findById: jest.fn(), findAll: jest.fn(), findDuplicate: jest.fn(),
  create: jest.fn(), update: jest.fn(), remove: jest.fn()
}));
const request = require("supertest");
const repository = require("../../src/modules/airports/repositories/airport.repository");
const app = require("../../src/app");
describe("airport routes", () => {
  beforeEach(() => jest.clearAllMocks());
  test("lists active airports publicly", async () => {
    repository.findPublic.mockResolvedValue([{ id: 1, airport_name: "Jinnah International Airport", airport_code: "KHI" }]);
    const response = await request(app).get("/api/v1/airports");
    expect(response.status).toBe(200);
    expect(response.body.data.airports).toHaveLength(1);
  });
  test("validates identifiers", async () => {
    const response = await request(app).get("/api/v1/airports/nope");
    expect(response.status).toBe(422);
  });
  test("protects admin airport routes", async () => {
    const response = await request(app).get("/api/v1/admin/airports");
    expect(response.status).toBe(401);
  });
});
