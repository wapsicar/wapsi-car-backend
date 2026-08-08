"use strict";
const { validatePasswordStrength } = require("../../src/services/password.service");

const getDemoPassword = (environmentKey, fallback) => {
  if (process.env.NODE_ENV === "production") throw new Error("Demo accounts cannot be seeded in production");
  const password = process.env[environmentKey] || fallback;
  validatePasswordStrength(password);
  return password;
};

module.exports = { getDemoPassword };
