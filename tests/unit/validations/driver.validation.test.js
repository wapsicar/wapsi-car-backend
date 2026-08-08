const schema = require("../../../src/modules/drivers/validations/driver.validation");
describe("driver validation", () => { test("normalizes driver identity fields", () => { const result = schema.createSchema.parse({ body: { full_name: " Test Driver ", mobile: "0300-123-4567", email: " DRIVER@EXAMPLE.COM ", password: "Strong@123", cnic: "42101-1234567-1", driving_licence_number: " dl-khi-1 " } });
  expect(result.body).toMatchObject({ full_name: "Test Driver", mobile: "03001234567", email: "driver@example.com", driving_licence_number: "DL-KHI-1" }); });
  test("rejects mismatched reset confirmation", () => { expect(() => schema.resetPasswordSchema.parse({ params: { driverId: 1 }, body: { password: "Strong@123", confirm_password: "Other@123" } })).toThrow(); }); });
