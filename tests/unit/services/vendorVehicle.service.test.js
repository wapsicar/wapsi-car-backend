jest.mock("../../../src/modules/vehicles/repositories/vehicle.repository", () => ({
  findVendorVehicleById: jest.fn(), registrationNumberExists: jest.fn(), create: jest.fn(), update: jest.fn(),
  updateStatus: jest.fn(), updateAvailabilityStatus: jest.fn(), hasActiveBooking: jest.fn(), softDelete: jest.fn(),
  listByVendor: jest.fn(), countByVendor: jest.fn()
}));
jest.mock("../../../src/modules/vehicle-types/repositories/vehicleType.repository", () => ({ findById: jest.fn() }));
jest.mock("../../../src/modules/vendors/repositories/vendorVehicleTypes.repository", () => ({ findAll: jest.fn() }));
const repository = require("../../../src/modules/vehicles/repositories/vehicle.repository");
const vehicleTypes = require("../../../src/modules/vehicle-types/repositories/vehicleType.repository");
const assignments = require("../../../src/modules/vendors/repositories/vendorVehicleTypes.repository");
const service = require("../../../src/modules/vehicles/services/vendorVehicle.service");

describe("vendor vehicle service", () => {
  beforeEach(() => jest.clearAllMocks());
  test("creates a pending inactive vehicle for an assigned active type", async () => {
    vehicleTypes.findById.mockResolvedValue({ id: 2, status: "active" });
    assignments.findAll.mockResolvedValue([{ id: 2 }]);
    repository.registrationNumberExists.mockResolvedValue(false);
    repository.create.mockResolvedValue({ id: 8, status: "pending" });
    await service.createVehicle(4, { vehicleTypeId: 2, make: "Toyota", model: "Corolla", registrationNumber: "ABC-123" });
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ vendorId: 4, status: "pending", availabilityStatus: "inactive" }));
  });
  test("rejects duplicate registration numbers", async () => {
    vehicleTypes.findById.mockResolvedValue({ id: 2, status: "active" });
    assignments.findAll.mockResolvedValue([{ id: 2 }]);
    repository.registrationNumberExists.mockResolvedValue(true);
    await expect(service.createVehicle(4, { vehicleTypeId: 2, registrationNumber: "ABC-123" }))
      .rejects.toMatchObject({ errorCode: "REGISTRATION_NUMBER_EXISTS" });
  });
  test("does not deactivate a vehicle with an active booking", async () => {
    repository.findVendorVehicleById.mockResolvedValue({ id: 8, vendor_id: 4, status: "approved", ac_status: "available" });
    repository.hasActiveBooking.mockResolvedValue(true);
    await expect(service.updateAvailability(4, 8, "inactive"))
      .rejects.toMatchObject({ errorCode: "VEHICLE_HAS_ACTIVE_BOOKING" });
    expect(repository.updateAvailabilityStatus).not.toHaveBeenCalled();
  });
});
