jest.mock("../../../src/modules/vehicle-types/repositories/vehicleType.repository", () => ({
  findPublic: jest.fn(), findById: jest.fn(), findAll: jest.fn(),
  findDuplicate: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn()
}));

const repository = require("../../../src/modules/vehicle-types/repositories/vehicleType.repository");
const service = require("../../../src/modules/vehicle-types/services/vehicleType.service");

describe("vehicle type service", () => {
  beforeEach(() => jest.clearAllMocks());

  test("creates a unique vehicle type", async () => {
    const record = { id: 5, vehicle_name: "Mini Van", seating_capacity: 7 };
    repository.findDuplicate.mockResolvedValue(null);
    repository.create.mockResolvedValue(5);
    repository.findById.mockResolvedValue(record);

    await expect(service.createVehicleType({
      vehicleName: "Mini Van", seatingCapacity: 7, imageUrl: null,
      sortOrder: 2, status: "active"
    })).resolves.toEqual(record);
    expect(repository.create).toHaveBeenCalledTimes(1);
  });

  test("rejects duplicate names", async () => {
    repository.findDuplicate.mockResolvedValue({ id: 1 });
    await expect(service.createVehicleType({ vehicleName: "Sedan" }))
      .rejects.toMatchObject({ statusCode: 409, errorCode: "VEHICLE_TYPE_ALREADY_EXISTS" });
    expect(repository.create).not.toHaveBeenCalled();
  });

  test("rejects missing vehicle types", async () => {
    repository.findById.mockResolvedValue(null);
    await expect(service.getVehicleType(999))
      .rejects.toMatchObject({ statusCode: 404, errorCode: "VEHICLE_TYPE_NOT_FOUND" });
  });
});
