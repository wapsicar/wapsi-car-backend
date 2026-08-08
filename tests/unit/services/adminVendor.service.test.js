jest.mock("../../../src/modules/vendors/repositories/vendor.repository", () => ({
  findById: jest.fn(), findAll: jest.fn(), findDuplicate: jest.fn(), create: jest.fn(),
  createWallet: jest.fn(), update: jest.fn(), approve: jest.fn(), softDelete: jest.fn(),
  updatePasswordHash: jest.fn()
}));
jest.mock("../../../src/modules/cities/repositories/city.repository", () => ({ findById: jest.fn() }));
jest.mock("../../../src/services/password.service", () => ({
  validatePasswordStrength: jest.fn(), hashPassword: jest.fn()
}));
jest.mock("../../../src/services/refreshToken.service", () => ({ logoutAllDevices: jest.fn() }));
jest.mock("../../../src/services/transaction.service", () => ({
  runInTransaction: jest.fn((callback) => callback({ transaction: true }))
}));

const repository = require("../../../src/modules/vendors/repositories/vendor.repository");
const cityRepository = require("../../../src/modules/cities/repositories/city.repository");
const passwordService = require("../../../src/services/password.service");
const refreshTokens = require("../../../src/services/refreshToken.service");
const service = require("../../../src/modules/vendors/services/adminVendor.service");

describe("admin vendor service", () => {
  beforeEach(() => jest.clearAllMocks());

  test("creates a vendor and wallet atomically without storing the plaintext password", async () => {
    cityRepository.findById.mockResolvedValue({ id: 2, status: "active" });
    repository.findDuplicate.mockResolvedValue(null);
    passwordService.hashPassword.mockResolvedValue("vendor-hash");
    repository.create.mockResolvedValue(9);
    repository.findById.mockResolvedValue({ id: 9, email: "vendor@example.com" });

    await service.createVendor({
      vendorName: "Road Travel", ownerName: "Test Owner", email: "vendor@example.com",
      mobile: "03001234567", cnic: "4210112345671", password: "Strong@123",
      address: "Karachi", cityId: 2, commissionPercentage: 10,
      minimumWalletBalance: 0, status: "pending"
    }, 1);

    expect(repository.create).toHaveBeenCalledWith(
      { transaction: true }, expect.objectContaining({ passwordHash: "vendor-hash", actorAdminId: 1 })
    );
    expect(repository.create.mock.calls[0][1]).not.toHaveProperty("password");
    expect(repository.createWallet).toHaveBeenCalledWith({ transaction: true }, 9);
  });

  test("rejects an inactive or unknown operating city", async () => {
    cityRepository.findById.mockResolvedValue(null);
    await expect(service.createVendor({ cityId: 99 }, 1))
      .rejects.toMatchObject({ errorCode: "INVALID_CITY_ID" });
    expect(repository.create).not.toHaveBeenCalled();
  });

  test("approves a vendor and revokes existing sessions", async () => {
    repository.findById
      .mockResolvedValueOnce({ id: 7, status: "pending" })
      .mockResolvedValueOnce({ id: 7, status: "active" });
    await service.updateVendorStatus(7, "active", 1);
    expect(repository.approve).toHaveBeenCalledWith(7, 1);
    expect(refreshTokens.logoutAllDevices).toHaveBeenCalledWith({ userType: "vendor", userId: 7 });
  });

  test("hashes password resets and revokes all vendor sessions", async () => {
    repository.findById.mockResolvedValue({ id: 7, status: "active" });
    passwordService.hashPassword.mockResolvedValue("new-hash");
    await service.resetVendorPassword(7, "NewStrong@123");
    expect(repository.updatePasswordHash).toHaveBeenCalledWith(7, "new-hash");
    expect(refreshTokens.logoutAllDevices).toHaveBeenCalledWith({ userType: "vendor", userId: 7 });
  });
});
