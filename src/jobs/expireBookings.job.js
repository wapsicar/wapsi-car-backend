"use strict";
const bookingRepository = require("../modules/bookings/repositories/booking.repository");
const requestRepository = require("../modules/bookings/repositories/bookingVendorRequest.repository");
const counterOfferRepository = require("../modules/booking-offers/repositories/counterOffer.repository");
const { runInTransaction } = require("../services/transaction.service");
const run = async ({ bookingId }) => runInTransaction(async (connection) => {
  const booking = await bookingRepository.findByIdForUpdate(bookingId, connection);
  if (!booking) return { bookingId, expired: false, reason: "not_found" };
  if (!["searching_vendor", "counter_offer_pending"].includes(booking.status)) return { bookingId, expired: false, reason: "status_changed" };
  if (!booking.expires_at || new Date(booking.expires_at).getTime() > Date.now()) return { bookingId, expired: false, reason: "not_due" };
  const result = await bookingRepository.expire(bookingId, connection);
  if (!result.affectedRows) return { bookingId, expired: false, reason: "concurrent_change" };
  await Promise.all([requestRepository.expireAllForBooking(bookingId, connection), counterOfferRepository.expirePendingByBookingId({ bookingId }, connection)]);
  return { bookingId, expired: true, booking };
}, { retries: 2 });
module.exports = { run };
