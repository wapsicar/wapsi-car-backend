"use strict";
const repository = require("../repositories/walletTransaction.repository"); const { buildPaginationMeta } = require("../../../utils/pagination"); const AppError = require("../../../utils/AppError");
const listVendorTransactions = async (vendorId, filters) => { const query = { vendorId, bookingId: filters.booking_id, transactionType: filters.transaction_type,
  paymentMethod: filters.payment_method, fromDate: filters.from_date, toDate: filters.to_date, minimumAmount: filters.minimum_amount, maximumAmount: filters.maximum_amount,
  search: filters.search, limit: filters.limit, offset: (filters.page - 1) * filters.limit }; const [rows, total] = await Promise.all([repository.getVendorTransactions(query), repository.countVendorTransactions(query)]);
  return { transactions: rows, pagination: buildPaginationMeta({ total, page: filters.page, limit: filters.limit }) }; };
const getVendorTransaction = async (vendorId, transactionId) => { const row = await repository.getDetailsById(transactionId); if (!row || Number(row.vendor_id) !== Number(vendorId)) throw new AppError("Wallet transaction not found", 404, "WALLET_TRANSACTION_NOT_FOUND"); return row; };
module.exports = { listVendorTransactions, getVendorTransaction };
