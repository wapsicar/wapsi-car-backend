const schema = require("../../../src/modules/users/validations/userAddress.validation");
test("normalizes address coordinates and defaults", () => {
  const result = schema.createAddressSchema.parse({ body: {
    address_label: " Home ", address: " Street 1, Karachi ", city_id: "1", latitude: "24.86", longitude: "67.01"
  }});
  expect(result.body).toMatchObject({ address_label: "Home", city_id: 1, latitude: 24.86, longitude: 67.01, is_default: false });
});
test("rejects out-of-range coordinates", () => {
  expect(() => schema.createAddressSchema.parse({ body: {
    address_label: "Home", address: "Street 1", latitude: 100, longitude: 67
  }})).toThrow();
});
