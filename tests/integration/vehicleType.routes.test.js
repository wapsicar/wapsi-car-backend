jest.mock("../../src/modules/vehicle-types/repositories/vehicleType.repository", () => ({
  findPublic: jest.fn(), findById: jest.fn(), findAll: jest.fn(),
  findDuplicate: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn()
}));

const request = require("supertest");
const repository = require("../../src/modules/vehicle-types/repositories/vehicleType.repository");
const app = require("../../src/app");

describe("vehicle type routes", () => {
  beforeEach(() => jest.clearAllMocks());

  test("lists active vehicle types publicly", async () => {
    repository.findPublic.mockResolvedValue([
      { id: 1, vehicle_name: "Sedan", seating_capacity: 4, status: "active" }
    ]);
    const response = await request(app).get("/api/v1/vehicle-types");
    expect(response.status).toBe(200);
    expect(response.body.data.vehicle_types).toHaveLength(1);
  });

  test("validates public identifiers", async () => {
    const response = await request(app).get("/api/v1/vehicle-types/nope");
    expect(response.status).toBe(422);
    expect(response.body.error_code).toBe("VALIDATION_ERROR");
  });

  test("protects admin vehicle type routes", async () => {
    const response = await request(app).get("/api/v1/admin/vehicle-types");
    expect(response.status).toBe(401);
    expect(response.body.error_code).toBe("TOKEN_REQUIRED");
  });
});
