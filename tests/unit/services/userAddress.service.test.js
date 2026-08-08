jest.mock("../../../src/modules/users/repositories/userAddress.repository", () => ({
  findAll: jest.fn(), findById: jest.fn(), clearDefault: jest.fn(), create: jest.fn(), update: jest.fn(),
  remove: jest.fn(), count: jest.fn(), lockAndCount: jest.fn(), setFallbackDefault: jest.fn()
}));
jest.mock("../../../src/modules/cities/repositories/city.repository", () => ({ findById: jest.fn() }));
jest.mock("../../../src/services/transaction.service", () => ({
  runInTransaction: jest.fn(async (callback) => callback({ execute: jest.fn() }))
}));
const repository = require("../../../src/modules/users/repositories/userAddress.repository");
const cityRepository = require("../../../src/modules/cities/repositories/city.repository");
const service = require("../../../src/modules/users/services/userAddress.service");
describe("user address service", () => {
  beforeEach(() => jest.clearAllMocks());
  test("makes the first saved address default", async () => {
    repository.lockAndCount.mockResolvedValue(0);
    cityRepository.findById.mockResolvedValue({ id: 1, status: "active" });
    repository.create.mockResolvedValue(7);
    repository.findById.mockResolvedValue({ id: 7, user_id: 4, is_default: 1 });
    await service.createAddress(4, { addressLabel: "Home", address: "Street 1", cityId: 1, latitude: 24.8, longitude: 67.1, isDefault: false });
    expect(repository.clearDefault).toHaveBeenCalled();
    expect(repository.create).toHaveBeenCalledWith(expect.any(Object), 4, expect.objectContaining({ isDefault: true }));
  });
  test("rejects inactive cities", async () => {
    cityRepository.findById.mockResolvedValue(null);
    await expect(service.createAddress(4, { cityId: 999 }))
      .rejects.toMatchObject({ errorCode: "INVALID_CITY_ID" });
  });
  test("promotes a fallback after deleting the default", async () => {
    repository.findById.mockResolvedValue({ id: 7, user_id: 4, is_default: 1 });
    await service.deleteAddress(4, 7);
    expect(repository.remove).toHaveBeenCalledWith(expect.any(Object), 4, 7);
    expect(repository.setFallbackDefault).toHaveBeenCalledWith(expect.any(Object), 4);
  });
});
