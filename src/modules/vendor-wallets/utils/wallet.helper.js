"use strict";
const toMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const assertMoney = (value, field = "amount") => { const amount = Number(value); if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) throw new RangeError(`${field} must be a positive monetary amount`); return toMoney(amount); };
const hasSufficientBalance = (balance, amount, minimumBalance = 0) => toMoney(balance) - toMoney(amount) >= toMoney(minimumBalance);
module.exports = { toMoney, assertMoney, hasSufficientBalance };
