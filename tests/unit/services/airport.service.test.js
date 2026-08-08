jest.mock("../../../src/modules/airports/repositories/airport.repository", () => ({
  findPublic: jest.fn(), findById: jest.fn(), findAll: jest.fn(), findDuplicate: jest.fn(),
  create: jest.fn(), update: jest.fn(), remove: jest.fn()
}));
const repository = require("../../../src/modules/airports/repositories/airport.repository");
const service = require("../../../src/modules/airports/services/airport.service");

describe("airport service", () => {
  beforeEach(() => jest.clearAllMocks());
  test("creates a unique airport", async () => {
    repository.findDuplicate.mockResolvedValue(null);
    repository.create.mockResolvedValue(4);
    repository.findById.mockResolvedValue({ id: 4, airport_name: "Jinnah International Airport", airport_code: "KHI" });
    await expect(service.createAirport({ airportName: "Jinnah International Airport", airportCode: "KHI", status: "active" }))
      .resolves.toMatchObject({ airport_code: "KHI" });
  });
  test("rejects duplicate airport names or codes", async () => {
    repository.findDuplicate.mockResolvedValue({ id: 1 });
    await expect(service.createAirport({ airportName: "Duplicate", airportCode: "KHI" }))
      .rejects.toMatchObject({ statusCode: 409, errorCode: "AIRPORT_ALREADY_EXISTS" });
  });
});
