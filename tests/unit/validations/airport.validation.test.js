const validation = require("../../../src/modules/airports/validations/airport.validation");
describe("airport validation", () => {
  test("normalizes IATA codes", () => {
    const result = validation.createAirportSchema.parse({ body: {
      airport_name: " Jinnah International Airport ", airport_code: "khi"
    }});
    expect(result.body).toEqual({
      airport_name: "Jinnah International Airport", airport_code: "KHI", status: "active"
    });
  });
  test("rejects invalid IATA codes", () => {
    expect(() => validation.createAirportSchema.parse({ body: {
      airport_name: "Valid Airport", airport_code: "KHI1"
    }})).toThrow();
  });
});
