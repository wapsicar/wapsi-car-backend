const {
  BOOKING_STATUSES,
  BOOKING_STATUS_VALUES,
  TERMINAL_BOOKING_STATUSES,
  CANCELLABLE_BOOKING_STATUSES
} = require("../../../src/constants/bookingStatus.constants");
const {
  SERVICE_TYPES,
  SERVICE_TYPE_VALUES,
  BOOKING_NUMBER_PREFIXES
} = require("../../../src/constants/serviceType.constants");

describe("domain constants", () => {
  test("booking status collections remain complete and immutable", () => {
    expect(BOOKING_STATUS_VALUES).toEqual(Object.values(BOOKING_STATUSES));
    expect(new Set(BOOKING_STATUS_VALUES).size).toBe(13);
    expect(TERMINAL_BOOKING_STATUSES).toContain(BOOKING_STATUSES.EXPIRED);
    expect(CANCELLABLE_BOOKING_STATUSES).not.toContain(
      BOOKING_STATUSES.RIDE_COMPLETED
    );
    expect(Object.isFrozen(BOOKING_STATUSES)).toBe(true);
    expect(Object.isFrozen(BOOKING_STATUS_VALUES)).toBe(true);
  });

  test("every supported service type has a booking-number prefix", () => {
    expect(SERVICE_TYPE_VALUES).toEqual(Object.values(SERVICE_TYPES));

    for (const serviceType of SERVICE_TYPE_VALUES) {
      expect(BOOKING_NUMBER_PREFIXES[serviceType]).toMatch(/^[A-Z]{2}$/);
    }
  });
});
