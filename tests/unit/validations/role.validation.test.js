const schema = require("../../../src/modules/roles/validations/role.validation");
describe("role validation", () => {
  test("normalizes role creation", () => {
    const result = schema.createRoleSchema.parse({ body: { role_name: " support_agent ", description: "" } });
    expect(result.body).toEqual({ role_name: "support_agent", description: null, status: "active" });
  });
  test("rejects duplicate permission assignment input only at service boundary", () => {
    const result = schema.replaceRolePermissionsSchema.parse({ params: { roleId: "2" }, body: { permissions: [
      { permission_id: "3", can_view: true }
    ] } });
    expect(result.body.permissions[0]).toEqual({
      permission_id: 3, can_view: true, can_create: false, can_edit: false, can_delete: false, can_approve: false
    });
  });
});
