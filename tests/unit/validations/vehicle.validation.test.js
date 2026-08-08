const schema = require("../../../src/modules/vehicles/validations/vehicle.validation");
describe("vehicle validation", () => {
  test("normalizes registration numbers and numeric fields", () => {
    const result = schema.createSchema.parse({ body: { vehicle_type_id: "2", make: " Toyota ", model: " Corolla ", model_year: "2024", registration_number: " abc 123 " } });
    expect(result.body).toMatchObject({ vehicle_type_id: 2, make: "Toyota", model: "Corolla", model_year: 2024, registration_number: "ABC123" });
  });
  test("parses false query values without boolean coercion surprises", () => {
    expect(schema.listSchema.parse({ query: { only_assignable: "false" } }).query.only_assignable).toBe(false);
  });
});
