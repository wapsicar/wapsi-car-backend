const {
  generateRefreshToken,
  verifyRefreshToken,
  hashRefreshToken,
  getTokenExpiryDate
} = require("./jwt.service");

const refreshTokenRepository = require("../modules/auth/repositories/refreshToken.repository");

const AppError = require("../utils/AppError");

/*
|--------------------------------------------------------------------------
| Create Refresh Token
|--------------------------------------------------------------------------
*/

const createRefreshToken = async ({
  userType,
  userId,
  deviceName = null,
  ipAddress = null
}) => {

  const { token } = generateRefreshToken({
    id: userId,
    userType,
    deviceName
  });

  const tokenHash = hashRefreshToken(token);

  const expiresAt = getTokenExpiryDate(token);

  await refreshTokenRepository.create({
    userType,
    userId,
    tokenHash,
    deviceName,
    ipAddress,
    expiresAt
  });

  return token;

};

/*
|--------------------------------------------------------------------------
| Validate Refresh Token
|--------------------------------------------------------------------------
*/

const validateRefreshToken = async (refreshToken) => {

  const decoded = verifyRefreshToken(refreshToken);

  const tokenHash = hashRefreshToken(refreshToken);

  const storedToken =
    await refreshTokenRepository.findActiveByTokenHash(
      tokenHash
    );

  if (!storedToken) {
    throw new AppError(
      "Refresh token is invalid or expired",
      401,
      "INVALID_REFRESH_TOKEN"
    );
  }

  return {
    decoded,
    storedToken,
    tokenHash
  };

};

/*
|--------------------------------------------------------------------------
| Logout Current Device
|--------------------------------------------------------------------------
*/

const logoutCurrentDevice = async (
  refreshToken
) => {

  const tokenHash = hashRefreshToken(
    refreshToken
  );

  return refreshTokenRepository.revokeByTokenHash(
    tokenHash
  );

};

/*
|--------------------------------------------------------------------------
| Logout All Devices
|--------------------------------------------------------------------------
*/

const logoutAllDevices = async ({
  userType,
  userId
}) => {

  return refreshTokenRepository.revokeAllByUser({
    userType,
    userId
  });

};

/*
|--------------------------------------------------------------------------
| Logout Other Devices
|--------------------------------------------------------------------------
*/

const logoutOtherDevices = async ({
  refreshToken
}) => {

  const {
    decoded,
    tokenHash
  } = await validateRefreshToken(refreshToken);

  return refreshTokenRepository.revokeOtherTokens({

    userType: decoded.type,

    userId: decoded.sub,

    currentTokenHash: tokenHash

  });

};

/*
|--------------------------------------------------------------------------
| Cleanup
|--------------------------------------------------------------------------
*/

const cleanupExpiredTokens = async () => {

  return refreshTokenRepository.deleteExpiredTokens();

};

module.exports = {

  createRefreshToken,

  validateRefreshToken,

  logoutCurrentDevice,

  logoutAllDevices,

  logoutOtherDevices,

  cleanupExpiredTokens

};