const validation = require("../../../src/modules/vehicle-types/validations/vehicleType.validation");

describe("vehicle type validation", () => {
  test("normalizes a valid create payload", () => {
    const result = validation.createVehicleTypeSchema.parse({ body: {
      vehicle_name: "  Mini Van  ", seating_capacity: "7", image_url: "",
      sort_order: "3"
    }});
    expect(result.body).toEqual({
      vehicle_name: "Mini Van", seating_capacity: 7, image_url: null,
      sort_order: 3, status: "active"
    });
  });

  test("rejects unsafe or impossible values", () => {
    expect(() => validation.createVehicleTypeSchema.parse({ body: {
      vehicle_name: "<script>", seating_capacity: 0
    }})).toThrow();
  });

  test("requires at least one update field", () => {
    expect(() => validation.updateVehicleTypeSchema.parse({
      params: { vehicleTypeId: "1" }, body: {}
    })).toThrow();
  });
});
