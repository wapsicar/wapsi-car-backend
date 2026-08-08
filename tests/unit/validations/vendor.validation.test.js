const schema = require("../../../src/modules/vendors/validations/vendor.validation");

describe("vendor validation", () => {
  test("normalizes vendor identity and contact fields", () => {
    const result = schema.createVendorSchema.parse({ body: {
      vendor_name: " Road Travel ", owner_name: " Test Owner ", mobile: "0300-123-4567",
      email: " VENDOR@EXAMPLE.COM ", password: "Strong@123", cnic: "42101-1234567-1",
      address: " Main Road, Karachi ", city_id: "2"
    }});
    expect(result.body).toMatchObject({
      vendor_name: "Road Travel", owner_name: "Test Owner", mobile: "03001234567",
      email: "vendor@example.com", city_id: 2, status: "pending"
    });
  });

  test("rejects mismatched password reset confirmation", () => {
    expect(() => schema.resetVendorPasswordSchema.parse({
      params: { vendorId: "5" }, body: { password: "Strong@123", confirm_password: "Different@123" }
    })).toThrow();
  });
});
