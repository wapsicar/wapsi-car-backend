jest.mock("../../../src/modules/roles/repositories/role.repository", () => ({
  findAll: jest.fn(), findById: jest.fn(), findByName: jest.fn(), create: jest.fn(),
  update: jest.fn(), countAdmins: jest.fn(), remove: jest.fn()
}));
const repository = require("../../../src/modules/roles/repositories/role.repository");
const service = require("../../../src/modules/roles/services/role.service");
describe("role service", () => {
  beforeEach(() => jest.clearAllMocks());
  test("prevents changing the super admin role", async () => {
    repository.findById.mockResolvedValue({ id: 1, role_name: "super_admin" });
    await expect(service.updateRole(1, { status: "inactive" }))
      .rejects.toMatchObject({ statusCode: 409, errorCode: "PROTECTED_ROLE" });
    expect(repository.update).not.toHaveBeenCalled();
  });
  test("prevents deleting an assigned role", async () => {
    repository.findById.mockResolvedValue({ id: 2, role_name: "dispatcher" });
    repository.countAdmins.mockResolvedValue(3);
    await expect(service.deleteRole(2)).rejects.toMatchObject({ errorCode: "ROLE_IN_USE" });
    expect(repository.remove).not.toHaveBeenCalled();
  });
  test("creates a unique role", async () => {
    repository.findByName.mockResolvedValue(null);
    repository.create.mockResolvedValue(4);
    repository.findById.mockResolvedValue({ id: 4, role_name: "support_agent" });
    await expect(service.createRole({ roleName: "support_agent", status: "active" }))
      .resolves.toMatchObject({ id: 4 });
  });
});
