jest.mock("../../../src/modules/admins/repositories/admin.repository", () => ({
  findAll: jest.fn(), findById: jest.fn(), findDuplicate: jest.fn(), create: jest.fn(), update: jest.fn(), softDelete: jest.fn(), updatePasswordHash: jest.fn()
}));
jest.mock("../../../src/modules/roles/services/role.service", () => ({ getRole: jest.fn() }));
jest.mock("../../../src/services/password.service", () => ({
  validatePasswordStrength: jest.fn(), hashPassword: jest.fn()
}));
jest.mock("../../../src/services/refreshToken.service", () => ({ logoutAllDevices: jest.fn() }));
const repository = require("../../../src/modules/admins/repositories/admin.repository");
const roleService = require("../../../src/modules/roles/services/role.service");
const passwordService = require("../../../src/services/password.service");
const refreshTokens = require("../../../src/services/refreshToken.service");
const service = require("../../../src/modules/admins/services/admin.service");

describe("admin service", () => {
  beforeEach(() => jest.clearAllMocks());
  test("hashes passwords when creating an admin", async () => {
    roleService.getRole.mockResolvedValue({ id: 2, role_name: "dispatcher", status: "active" });
    repository.findDuplicate.mockResolvedValue(null);
    passwordService.hashPassword.mockResolvedValue("hashed-password");
    repository.create.mockResolvedValue(8);
    repository.findById.mockResolvedValue({ id: 8, email: "admin@example.com", role_name: "dispatcher" });
    await service.createAdmin({ name: "Test Admin", email: "admin@example.com", mobile: "03001234567", password: "Strong@123", roleId: 2, status: "active" }, "super_admin");
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ passwordHash: "hashed-password" }));
    expect(repository.create.mock.calls[0][0]).not.toHaveProperty("password");
  });
  test("rejects inactive assigned roles", async () => {
    roleService.getRole.mockResolvedValue({ id: 2, role_name: "dispatcher", status: "inactive" });
    await expect(service.createAdmin({ roleId: 2 }, "super_admin"))
      .rejects.toMatchObject({ errorCode: "ROLE_NOT_ACTIVE" });
  });
  test("prevents self-deactivation", async () => {
    repository.findById.mockResolvedValue({ id: 5, role_id: 2, status: "active", role_name: "dispatcher" });
    await expect(service.updateAdmin(5, { status: "blocked" }, { id: 5, role: "dispatcher" }))
      .rejects.toMatchObject({ errorCode: "SELF_MANAGEMENT_NOT_ALLOWED" });
  });
  test("prevents delegated admins from changing a super admin", async () => {
    repository.findById.mockResolvedValue({ id: 1, role_id: 1, status: "active", role_name: "super_admin" });
    await expect(service.updateAdmin(1, { status: "blocked" }, { id: 4, role: "support_agent" }))
      .rejects.toMatchObject({ statusCode: 403, errorCode: "SUPER_ADMIN_REQUIRED" });
  });
  test("revokes sessions after another admin is blocked", async () => {
    repository.findById
      .mockResolvedValueOnce({ id: 5, role_id: 2, status: "active", role_name: "dispatcher" })
      .mockResolvedValueOnce({ id: 5, role_id: 2, status: "blocked", role_name: "dispatcher" });
    await service.updateAdmin(5, { status: "blocked" }, { id: 1, role: "super_admin" });
    expect(refreshTokens.logoutAllDevices).toHaveBeenCalledWith({ userType: "admin", userId: 5 });
  });
  test("protects super admin accounts from deletion", async () => {
    repository.findById.mockResolvedValue({ id: 1, role_name: "super_admin" });
    await expect(service.deleteAdmin(1, { id: 2, role: "super_admin" }))
      .rejects.toMatchObject({ errorCode: "PROTECTED_ADMIN" });
  });
  test("hashes resets and revokes all target sessions", async () => {
    repository.findById.mockResolvedValue({ id: 5, role_name: "dispatcher" });
    passwordService.hashPassword.mockResolvedValue("new-hash");
    await service.resetAdminPassword(5, "NewStrong@123", { id: 1, role: "super_admin" });
    expect(repository.updatePasswordHash).toHaveBeenCalledWith(5, "new-hash");
    expect(refreshTokens.logoutAllDevices).toHaveBeenCalledWith({ userType: "admin", userId: 5 });
  });
});
