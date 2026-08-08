"use strict";
const offerRepository = require("../modules/booking-offers/repositories/counterOffer.repository");
const bookingRepository = require("../modules/bookings/repositories/booking.repository");
const { runInTransaction } = require("../services/transaction.service");
const run = async ({ counterOfferId }) => runInTransaction(async (connection) => {
  const offer = await offerRepository.findByIdForUpdate(counterOfferId, connection);
  if (!offer) return { counterOfferId, expired: false, reason: "not_found" };
  if (offer.status !== "pending") return { counterOfferId, expired: false, reason: "status_changed" };
  if (new Date(offer.expires_at).getTime() > Date.now()) return { counterOfferId, expired: false, reason: "not_due" };
  const result = await offerRepository.markExpired(counterOfferId, connection);
  if (!result.affectedRows) return { counterOfferId, expired: false, reason: "concurrent_change" };
  const remaining = await offerRepository.countPendingByBookingId(offer.booking_id, connection);
  if (remaining === 0) await bookingRepository.restoreSearchingVendorStatus(offer.booking_id, connection);
  return { counterOfferId, expired: true, offer };
}, { retries: 2 });
module.exports = { run };
