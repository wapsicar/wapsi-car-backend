jest.mock("../../../src/modules/drivers/repositories/driver.repository", () => ({ findVendorDriverById: jest.fn(), mobileExists: jest.fn(), emailExists: jest.fn(), cnicExists: jest.fn(),
  drivingLicenceExists: jest.fn(), create: jest.fn(), update: jest.fn(), updateStatus: jest.fn(), updateAvailabilityStatus: jest.fn(), updatePassword: jest.fn(), hasActiveAssignment: jest.fn(), softDelete: jest.fn(), list: jest.fn(), count: jest.fn() }));
jest.mock("../../../src/modules/cities/repositories/city.repository", () => ({ findById: jest.fn() }));
jest.mock("../../../src/modules/vendors/repositories/vendorCities.repository", () => ({ findAll: jest.fn() }));
jest.mock("../../../src/services/password.service", () => ({ validatePasswordStrength: jest.fn(), hashPassword: jest.fn() }));
jest.mock("../../../src/services/refreshToken.service", () => ({ logoutAllDevices: jest.fn() }));
const repository = require("../../../src/modules/drivers/repositories/driver.repository"); const cities = require("../../../src/modules/cities/repositories/city.repository");
const vendorCities = require("../../../src/modules/vendors/repositories/vendorCities.repository"); const passwords = require("../../../src/services/password.service");
const tokens = require("../../../src/services/refreshToken.service"); const service = require("../../../src/modules/drivers/services/vendorDriver.service");
describe("vendor driver service", () => { beforeEach(() => { jest.clearAllMocks(); repository.mobileExists.mockResolvedValue(false); repository.emailExists.mockResolvedValue(false); repository.cnicExists.mockResolvedValue(false); repository.drivingLicenceExists.mockResolvedValue(false); });
  test("hashes passwords and creates pending offline drivers", async () => { cities.findById.mockResolvedValue({ id: 2 }); vendorCities.findAll.mockResolvedValue([{ city_id: 2, status: "active" }]); passwords.hashPassword.mockResolvedValue("hash"); repository.create.mockResolvedValue({ id: 7 });
    await service.createDriver(4, { fullName: "Test Driver", mobile: "03001234567", email: null, password: "Strong@123", cnic: "42101-1234567-1", drivingLicenceNumber: "DL-123", cityId: 2 });
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ vendorId: 4, passwordHash: "hash", status: "pending", availabilityStatus: "offline" })); expect(repository.create.mock.calls[0][0]).not.toHaveProperty("password"); });
  test("rejects cities not assigned to the vendor", async () => { cities.findById.mockResolvedValue({ id: 2 }); vendorCities.findAll.mockResolvedValue([]);
    await expect(service.createDriver(4, { cityId: 2 }, 1)).rejects.toMatchObject({ errorCode: "INVALID_CITY_ID" }); });
  test("prevents availability changes during an active booking", async () => { repository.findVendorDriverById.mockResolvedValue({ id: 7, vendor_id: 4, status: "approved" }); repository.hasActiveAssignment.mockResolvedValue(true);
    await expect(service.updateAvailability(4, 7, "offline")).rejects.toMatchObject({ errorCode: "DRIVER_HAS_ACTIVE_BOOKING" }); });
  test("resets passwords and revokes driver sessions", async () => { repository.findVendorDriverById.mockResolvedValue({ id: 7 }); passwords.hashPassword.mockResolvedValue("new-hash");
    await service.resetPassword(4, 7, "NewStrong@123"); expect(repository.updatePassword).toHaveBeenCalledWith({ driverId: 7, passwordHash: "new-hash" }); expect(tokens.logoutAllDevices).toHaveBeenCalledWith({ userType: "driver", userId: 7 }); }); });
