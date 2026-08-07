"use strict";

const roundCurrency = (value) => Number(Number(value).toFixed(2));
const COMMISSION_TYPES = new Set(["percentage", "fixed"]);

const calculateCommission = ({
  amount,
  type = "percentage",
  value
}) => {
  const normalizedAmount = Number(amount);
  const normalizedValue = Number(value);

  if (!Number.isFinite(normalizedAmount) || normalizedAmount < 0) {
    throw new TypeError("Amount must be a non-negative number");
  }

  if (!Number.isFinite(normalizedValue) || normalizedValue < 0) {
    throw new TypeError("Commission value must be a non-negative number");
  }

  if (!COMMISSION_TYPES.has(type)) {
    throw new TypeError("Commission type must be percentage or fixed");
  }

  if (type === "percentage" && normalizedValue > 100) {
    throw new RangeError("Percentage commission cannot exceed 100");
  }

  const calculated = type === "percentage"
    ? normalizedAmount * (normalizedValue / 100)
    : normalizedValue;
  const commission = roundCurrency(Math.min(calculated, normalizedAmount));

  return {
    amount: roundCurrency(normalizedAmount),
    commission,
    netAmount: roundCurrency(normalizedAmount - commission),
    type,
    value: normalizedValue
  };
};

module.exports = calculateCommission;
module.exports.calculateCommission = calculateCommission;
