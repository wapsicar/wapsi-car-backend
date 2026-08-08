jest.mock("../../../src/modules/cities/repositories/city.repository", () => ({
  findPublic: jest.fn(),
  findById: jest.fn(),
  findAll: jest.fn(),
  findDuplicate: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  remove: jest.fn()
}));

const repository = require("../../../src/modules/cities/repositories/city.repository");
const service = require("../../../src/modules/cities/services/city.service");

describe("city service", () => {
  beforeEach(() => jest.clearAllMocks());

  test("rejects duplicate city/province pairs", async () => {
    repository.findDuplicate.mockResolvedValue({ id: 1 });

    await expect(service.createCity({
      cityName: "Karachi",
      provinceName: "Sindh"
    })).rejects.toMatchObject({ statusCode: 409, errorCode: "CITY_ALREADY_EXISTS" });
    expect(repository.create).not.toHaveBeenCalled();
  });

  test("creates and returns a city", async () => {
    repository.findDuplicate.mockResolvedValue(null);
    repository.create.mockResolvedValue(7);
    repository.findById.mockResolvedValue({
      id: 7,
      city_name: "Lahore",
      province_name: "Punjab",
      status: "active"
    });

    await expect(service.createCity({
      cityName: "Lahore",
      provinceName: "Punjab"
    })).resolves.toMatchObject({ id: 7, city_name: "Lahore" });
  });
});
