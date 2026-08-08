const schema = require("../../../src/modules/bookings/validations/bookingCreation.validation");

const hourlyPayload = {
  serviceId: 1,
  vehicleTypeId: 1,
  fromCityId: 1,
  pickupAddress: "Main Street",
  pickupLatitude: 24.86,
  pickupLongitude: 67.01,
  passengers: 2,
  luggage: 1,
  userOfferedFare: 2500,
  rentalHours: 5,
  packageType: "with_fuel"
};

describe("booking creation validation", () => {
  test("loads and accepts bounded hourly rental input", () => {
    expect(schema.createHourlyRentalBookingSchema.parse({ body: hourlyPayload }).body.rentalHours).toBe(5);
  });

  test.each([4, 11])("rejects rental hours outside the supported range: %s", (rentalHours) => {
    expect(() => schema.createHourlyRentalBookingSchema.parse({
      body: { ...hourlyPayload, rentalHours }
    })).toThrow();
  });
});
