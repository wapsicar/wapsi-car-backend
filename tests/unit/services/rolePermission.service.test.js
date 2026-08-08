jest.mock("../../../src/modules/roles/services/role.service", () => ({
  getRole: jest.fn(), assertMutable: jest.fn()
}));
jest.mock("../../../src/modules/roles/repositories/rolePermission.repository", () => ({
  findByRoleId: jest.fn(), replaceForRole: jest.fn()
}));
jest.mock("../../../src/modules/permissions/repositories/permission.repository", () => ({ findByIds: jest.fn() }));
jest.mock("../../../src/services/transaction.service", () => ({
  runInTransaction: jest.fn(async (callback) => callback({ execute: jest.fn() }))
}));
const roleService = require("../../../src/modules/roles/services/role.service");
const repository = require("../../../src/modules/roles/repositories/rolePermission.repository");
const permissionRepository = require("../../../src/modules/permissions/repositories/permission.repository");
const service = require("../../../src/modules/roles/services/rolePermission.service");

describe("role permission service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    roleService.getRole.mockResolvedValue({ id: 2, role_name: "dispatcher" });
    repository.findByRoleId.mockResolvedValue([]);
  });
  test("rejects duplicate permission assignments", async () => {
    const assignment = { permission_id: 3, can_view: true };
    await expect(service.replaceRolePermissions(2, [assignment, assignment]))
      .rejects.toMatchObject({ errorCode: "DUPLICATE_PERMISSION_ASSIGNMENT" });
  });
  test("validates permission IDs and replaces assignments", async () => {
    const assignments = [{ permission_id: 3, can_view: true }];
    permissionRepository.findByIds.mockResolvedValue([{ id: 3 }]);
    await service.replaceRolePermissions(2, assignments);
    expect(repository.replaceForRole).toHaveBeenCalledWith(expect.any(Object), 2, assignments);
  });
});
