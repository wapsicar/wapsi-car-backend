jest.mock("../../../src/modules/vehicles/repositories/vehicle.repository", () => ({
  getDetailsById: jest.fn(), list: jest.fn(), count: jest.fn(), hasActiveBooking: jest.fn(), updateStatus: jest.fn(), softDelete: jest.fn()
}));
const repository = require("../../../src/modules/vehicles/repositories/vehicle.repository");
const service = require("../../../src/modules/vehicles/services/adminVehicle.service");
describe("admin vehicle service", () => {
  beforeEach(() => jest.clearAllMocks());
  test("records the approving admin", async () => {
    repository.getDetailsById.mockResolvedValueOnce({ id: 5, status: "pending" }).mockResolvedValueOnce({ id: 5, status: "approved" });
    repository.hasActiveBooking.mockResolvedValue(false);
    await service.updateStatus(5, "approved", 1);
    expect(repository.updateStatus).toHaveBeenCalledWith({ vehicleId: 5, status: "approved", approvedByAdminId: 1 });
  });
  test("prevents blocking an actively assigned vehicle", async () => {
    repository.getDetailsById.mockResolvedValue({ id: 5, status: "approved" });
    repository.hasActiveBooking.mockResolvedValue(true);
    await expect(service.updateStatus(5, "blocked", 1)).rejects.toMatchObject({ errorCode: "VEHICLE_HAS_ACTIVE_BOOKING" });
  });
});
