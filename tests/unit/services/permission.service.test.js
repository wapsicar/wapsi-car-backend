jest.mock("../../../src/modules/permissions/repositories/permission.repository", () => ({ findAll: jest.fn() }));
const repository = require("../../../src/modules/permissions/repositories/permission.repository");
const service = require("../../../src/modules/permissions/services/permission.service");
test("groups permissions by module", async () => {
  repository.findAll.mockResolvedValue([
    { id: 1, permission_key: "vendors", module_name: "vendors" },
    { id: 2, permission_key: "drivers", module_name: "drivers" }
  ]);
  const result = await service.listPermissions();
  expect(result.permissions).toHaveLength(2);
  expect(result.modules).toHaveLength(2);
});
