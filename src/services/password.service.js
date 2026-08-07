const bcrypt = require("bcryptjs");

const AppError = require("../utils/AppError");

const DEFAULT_SALT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

const validatePlainPassword = (password) => {
  if (typeof password !== "string") {
    throw new AppError(
      "Password must be a string",
      422,
      "INVALID_PASSWORD"
    );
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`,
      422,
      "PASSWORD_TOO_SHORT"
    );
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new AppError(
      `Password must not exceed ${MAX_PASSWORD_LENGTH} characters`,
      422,
      "PASSWORD_TOO_LONG"
    );
  }

  return true;
};

const hashPassword = async (
  plainPassword,
  saltRounds = DEFAULT_SALT_ROUNDS
) => {
  validatePlainPassword(plainPassword);

  if (
    !Number.isInteger(saltRounds) ||
    saltRounds < 10 ||
    saltRounds > 15
  ) {
    throw new AppError(
      "Invalid password hashing configuration",
      500,
      "INVALID_PASSWORD_HASH_CONFIG"
    );
  }

  return bcrypt.hash(plainPassword, saltRounds);
};

const comparePassword = async (
  plainPassword,
  passwordHash
) => {
  if (
    typeof plainPassword !== "string" ||
    typeof passwordHash !== "string" ||
    !passwordHash.trim()
  ) {
    return false;
  }

  try {
    return await bcrypt.compare(
      plainPassword,
      passwordHash
    );
  } catch (error) {
    return false;
  }
};

const needsRehash = (passwordHash) => {
  if (
    typeof passwordHash !== "string" ||
    !passwordHash.trim()
  ) {
    return true;
  }

  try {
    const currentRounds = bcrypt.getRounds(passwordHash);

    return currentRounds !== DEFAULT_SALT_ROUNDS;
  } catch (error) {
    return true;
  }
};

const validatePasswordStrength = (password) => {
  validatePlainPassword(password);

  const errors = [];

  if (!/[a-z]/.test(password)) {
    errors.push(
      "Password must contain at least one lowercase letter"
    );
  }

  if (!/[A-Z]/.test(password)) {
    errors.push(
      "Password must contain at least one uppercase letter"
    );
  }

  if (!/[0-9]/.test(password)) {
    errors.push(
      "Password must contain at least one number"
    );
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push(
      "Password must contain at least one special character"
    );
  }

  if (errors.length > 0) {
    throw new AppError(
      "Password does not meet security requirements",
      422,
      "WEAK_PASSWORD",
      errors.map((message) => ({
        field: "password",
        message
      }))
    );
  }

  return true;
};

const generateTemporaryPassword = (
  length = 14
) => {
  const crypto = require("crypto");

  if (
    !Number.isInteger(length) ||
    length < 12 ||
    length > 64
  ) {
    throw new AppError(
      "Temporary password length must be between 12 and 64 characters",
      500,
      "INVALID_TEMPORARY_PASSWORD_LENGTH"
    );
  }

  const lowercase = "abcdefghijkmnopqrstuvwxyz";
  const uppercase = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const numbers = "23456789";
  const symbols = "!@#$%&*?";

  const allCharacters =
    lowercase + uppercase + numbers + symbols;

  const getRandomCharacter = (source) => {
    const index = crypto.randomInt(0, source.length);
    return source[index];
  };

  const passwordCharacters = [
    getRandomCharacter(lowercase),
    getRandomCharacter(uppercase),
    getRandomCharacter(numbers),
    getRandomCharacter(symbols)
  ];

  while (passwordCharacters.length < length) {
    passwordCharacters.push(
      getRandomCharacter(allCharacters)
    );
  }

  for (
    let index = passwordCharacters.length - 1;
    index > 0;
    index -= 1
  ) {
    const randomIndex = crypto.randomInt(
      0,
      index + 1
    );

    [
      passwordCharacters[index],
      passwordCharacters[randomIndex]
    ] = [
      passwordCharacters[randomIndex],
      passwordCharacters[index]
    ];
  }

  return passwordCharacters.join("");
};

module.exports = {
  DEFAULT_SALT_ROUNDS,
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
  hashPassword,
  comparePassword,
  needsRehash,
  validatePlainPassword,
  validatePasswordStrength,
  generateTemporaryPassword
};