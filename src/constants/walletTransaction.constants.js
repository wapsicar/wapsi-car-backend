"use strict";

const WALLET_STATUSES = Object.freeze({
  ACTIVE: "active",
  BLOCKED: "blocked",
  INACTIVE: "inactive"
});

const WALLET_TRANSACTION_DIRECTIONS = Object.freeze({
  CREDIT: "credit",
  DEBIT: "debit"
});

const WALLET_TRANSACTION_TYPES = Object.freeze({
  CREDIT: "credit",
  REFUND: "refund",
  ADJUSTMENT: "adjustment",
  COMMISSION_DEDUCTION: "commission_deduction",
  COMMISSION_REVERSAL: "commission_reversal",
  PENALTY: "penalty"
});

const PAYMENT_METHODS = Object.freeze({
  CASH: "cash",
  BANK_TRANSFER: "bank_transfer",
  EASYPAISA: "easypaisa",
  JAZZCASH: "jazzcash",
  CHEQUE: "cheque",
  ADJUSTMENT: "adjustment",
  SYSTEM: "system"
});

module.exports = {
  WALLET_STATUSES,
  WALLET_STATUS_VALUES: Object.freeze(Object.values(WALLET_STATUSES)),
  WALLET_TRANSACTION_DIRECTIONS,
  WALLET_TRANSACTION_DIRECTION_VALUES: Object.freeze(
    Object.values(WALLET_TRANSACTION_DIRECTIONS)
  ),
  WALLET_TRANSACTION_TYPES,
  WALLET_TRANSACTION_TYPE_VALUES: Object.freeze(
    Object.values(WALLET_TRANSACTION_TYPES)
  ),
  PAYMENT_METHODS,
  PAYMENT_METHOD_VALUES: Object.freeze(Object.values(PAYMENT_METHODS))
};
