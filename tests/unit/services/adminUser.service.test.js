jest.mock("../../../src/modules/users/repositories/user.repository", () => ({ findById: jest.fn(), findAll: jest.fn(), update: jest.fn(), softDelete: jest.fn() }));
jest.mock("../../../src/services/refreshToken.service", () => ({ logoutAllDevices: jest.fn() }));
const repository = require("../../../src/modules/users/repositories/user.repository");
const tokens = require("../../../src/services/refreshToken.service");
const service = require("../../../src/modules/users/services/adminUser.service");
describe("admin user service", () => {
  beforeEach(() => jest.clearAllMocks());
  test("revokes sessions after blocking a user", async () => {
    repository.findById
      .mockResolvedValueOnce({ id: 4, status: "active" })
      .mockResolvedValueOnce({ id: 4, status: "blocked" });
    await service.updateUserStatus(4, "blocked");
    expect(tokens.logoutAllDevices).toHaveBeenCalledWith({ userType: "user", userId: 4 });
  });
  test("soft deletes users and revokes sessions", async () => {
    repository.findById.mockResolvedValue({ id: 4, status: "active" });
    await service.deleteUser(4);
    expect(repository.softDelete).toHaveBeenCalledWith(4);
    expect(tokens.logoutAllDevices).toHaveBeenCalled();
  });
});
