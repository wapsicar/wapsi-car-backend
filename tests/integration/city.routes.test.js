jest.mock("../../src/modules/cities/repositories/city.repository", () => ({
  findPublic: jest.fn(),
  findById: jest.fn(),
  findAll: jest.fn(),
  findDuplicate: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  remove: jest.fn()
}));

jest.mock("../../src/queues/connection", () => {
  const createQueue = () => ({
    add: jest.fn(),
    getJob: jest.fn(),
    getWaitingCount: jest.fn(),
    getActiveCount: jest.fn(),
    getCompletedCount: jest.fn(),
    getFailedCount: jest.fn(),
    getDelayedCount: jest.fn(),
    getPausedCount: jest.fn()
  });
  const createQueueEvents = () => ({ on: jest.fn() });

  return {
    createQueue,
    createQueueEvents,
    createWorker: jest.fn(),
    closeQueues: jest.fn()
  };
});

const request = require("supertest");
const repository = require("../../src/modules/cities/repositories/city.repository");
const app = require("../../src/app");

describe("city routes", () => {
  beforeEach(() => jest.clearAllMocks());

  test("lists active cities publicly", async () => {
    repository.findPublic.mockResolvedValue([
      { id: 1, city_name: "Karachi", province_name: "Sindh", status: "active" }
    ]);

    const response = await request(app).get("/api/v1/cities");

    expect(response.status).toBe(200);
    expect(response.body.data.cities).toHaveLength(1);
    expect(repository.findPublic).toHaveBeenCalledTimes(1);
  });

  test("validates public city identifiers", async () => {
    const response = await request(app).get("/api/v1/cities/not-an-id");

    expect(response.status).toBe(422);
    expect(response.body.error_code).toBe("VALIDATION_ERROR");
    expect(repository.findById).not.toHaveBeenCalled();
  });

  test("returns 404 for an unknown active city", async () => {
    repository.findById.mockResolvedValue(null);

    const response = await request(app).get("/api/v1/cities/999");

    expect(response.status).toBe(404);
    expect(response.body.error_code).toBe("CITY_NOT_FOUND");
  });

  test("protects admin city routes", async () => {
    const response = await request(app).get("/api/v1/admin/cities");

    expect(response.status).toBe(401);
    expect(response.body.error_code).toBe("TOKEN_REQUIRED");
  });
});
