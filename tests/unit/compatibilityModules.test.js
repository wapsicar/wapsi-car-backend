"use strict";

describe("legacy compatibility modules", () => {
  test("expose canonical booking and counter-offer implementations", () => {
    expect(require("../../src/modules/bookings/services/adminBooking.service")).toBe(require("../../src/modules/bookings/services/bookingQuery.service"));
    expect(require("../../src/modules/bookings/routes/vendorBooking.routes")).toBe(require("../../src/modules/bookings/routes/vendorBookingQuery.routes"));
    expect(require("../../src/modules/booking-offers/services/counterOfferCreation.service").createCounterOffer).toBe(
      require("../../src/modules/bookings/services/vendorAcceptance.service").createCounterOffer
    );
    expect(require("../../src/modules/booking-offers/services/counterOfferExpiry.service").run).toEqual(expect.any(Function));
  });

  test("expose canonical security and transaction helpers", () => {
    expect(require("../../src/middlewares/rateLimit.middleware")).toBe(require("../../src/config/rateLimit"));
    expect(require("../../src/utils/transaction")).toBe(require("../../src/services/transaction.service"));
    expect(require("../../src/modules/auth/services/token.service").verifyAccessToken).toEqual(expect.any(Function));
    expect(require("../../src/modules/auth/services/passwordReset.service").resetPassword).toEqual(expect.any(Function));
  });
});
