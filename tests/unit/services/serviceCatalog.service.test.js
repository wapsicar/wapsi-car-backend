jest.mock("../../../src/modules/service-catalog/repositories/service.repository", () => ({
  findPublic: jest.fn(), findById: jest.fn(), findAll: jest.fn(), findDuplicate: jest.fn(),
  create: jest.fn(), update: jest.fn(), remove: jest.fn()
}));
const repository = require("../../../src/modules/service-catalog/repositories/service.repository");
const service = require("../../../src/modules/service-catalog/services/service.service");

describe("service catalog service", () => {
  beforeEach(() => jest.clearAllMocks());
  test("creates a unique service", async () => {
    repository.findDuplicate.mockResolvedValue(null);
    repository.create.mockResolvedValue(3);
    repository.findById.mockResolvedValue({ id: 3, service_key: "airport_transfer", service_name: "Airport Transfer" });
    await expect(service.createService({ serviceKey: "airport_transfer", serviceName: "Airport Transfer", status: "active" }))
      .resolves.toMatchObject({ id: 3 });
  });
  test("rejects duplicate service identifiers", async () => {
    repository.findDuplicate.mockResolvedValue({ id: 1 });
    await expect(service.createService({ serviceKey: "local", serviceName: "Local" }))
      .rejects.toMatchObject({ statusCode: 409, errorCode: "SERVICE_ALREADY_EXISTS" });
  });
});
