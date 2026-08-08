const schema = require("../../../src/modules/admins/validations/admin.validation");
describe("admin validation", () => {
  test("normalizes contact details", () => {
    const result = schema.createAdminSchema.parse({ body: {
      name: " Test Admin ", email: " ADMIN@EXAMPLE.COM ", mobile: "0300-123-4567",
      password: "Strong@123", role_id: "2"
    }});
    expect(result.body).toMatchObject({ name: "Test Admin", email: "admin@example.com", mobile: "03001234567", role_id: 2, status: "active" });
  });
  test("rejects weak passwords", () => {
    expect(() => schema.createAdminSchema.parse({ body: {
      name: "Test Admin", email: "admin@example.com", mobile: "03001234567", password: "weakpass", role_id: 2
    }})).toThrow();
  });
});
