const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const environment = require("../config/environment");
const AppError = require("../utils/AppError");

/*
|--------------------------------------------------------------------------
| Supported Account Types
|--------------------------------------------------------------------------
*/

const SUPPORTED_USER_TYPES = Object.freeze([
  "admin",
  "vendor",
  "driver",
  "user"
]);

/*
|--------------------------------------------------------------------------
| Token Helpers
|--------------------------------------------------------------------------
*/

const validateUserType = (userType) => {
  if (!SUPPORTED_USER_TYPES.includes(userType)) {
    throw new AppError(
      "Invalid authentication account type",
      500,
      "INVALID_ACCOUNT_TYPE"
    );
  }
};

const normalizePermissions = (permissions = []) => {
  if (!Array.isArray(permissions)) {
    return [];
  }

  return [...new Set(
    permissions
      .filter((permission) => typeof permission === "string")
      .map((permission) => permission.trim())
      .filter(Boolean)
  )];
};

const generateTokenId = () => {
  return crypto.randomUUID();
};

/*
|--------------------------------------------------------------------------
| Access Token
|--------------------------------------------------------------------------
*/

const generateAccessToken = ({
  id,
  userType,
  role = null,
  vendorId = null,
  permissions = []
}) => {
  if (!id) {
    throw new AppError(
      "Account ID is required for access token generation",
      500,
      "TOKEN_ACCOUNT_ID_REQUIRED"
    );
  }

  validateUserType(userType);

  const payload = {
    sub: String(id),
    type: userType,
    role,
    vendor_id: vendorId ? String(vendorId) : null,
    permissions: normalizePermissions(permissions),
    token_type: "access"
  };

  return jwt.sign(
    payload,
    environment.jwt.accessSecret,
    {
      expiresIn: environment.jwt.accessExpiresIn,
      issuer: environment.app.name,
      audience: "wapsicar-clients",
      jwtid: generateTokenId(),
      algorithm: "HS256"
    }
  );
};

/*
|--------------------------------------------------------------------------
| Refresh Token
|--------------------------------------------------------------------------
*/

const generateRefreshToken = ({
  id,
  userType,
  deviceName = null
}) => {
  if (!id) {
    throw new AppError(
      "Account ID is required for refresh token generation",
      500,
      "TOKEN_ACCOUNT_ID_REQUIRED"
    );
  }

  validateUserType(userType);

  const tokenId = generateTokenId();

  const payload = {
    sub: String(id),
    type: userType,
    device_name: deviceName,
    token_type: "refresh"
  };

  const token = jwt.sign(
    payload,
    environment.jwt.refreshSecret,
    {
      expiresIn: environment.jwt.refreshExpiresIn,
      issuer: environment.app.name,
      audience: "wapsicar-refresh",
      jwtid: tokenId,
      algorithm: "HS256"
    }
  );

  return {
    token,
    tokenId
  };
};

/*
|--------------------------------------------------------------------------
| Verification
|--------------------------------------------------------------------------
*/

const verifyAccessToken = (token) => {
  if (!token || typeof token !== "string") {
    throw new AppError(
      "Authentication token is required",
      401,
      "TOKEN_REQUIRED"
    );
  }

  const decoded = jwt.verify(
    token,
    environment.jwt.accessSecret,
    {
      issuer: environment.app.name,
      audience: "wapsicar-clients",
      algorithms: ["HS256"]
    }
  );

  if (decoded.token_type !== "access") {
    throw new AppError(
      "Invalid access token type",
      401,
      "INVALID_TOKEN_TYPE"
    );
  }

  validateUserType(decoded.type);

  return decoded;
};

const verifyRefreshToken = (token) => {
  if (!token || typeof token !== "string") {
    throw new AppError(
      "Refresh token is required",
      401,
      "REFRESH_TOKEN_REQUIRED"
    );
  }

  const decoded = jwt.verify(
    token,
    environment.jwt.refreshSecret,
    {
      issuer: environment.app.name,
      audience: "wapsicar-refresh",
      algorithms: ["HS256"]
    }
  );

  if (decoded.token_type !== "refresh") {
    throw new AppError(
      "Invalid refresh token type",
      401,
      "INVALID_TOKEN_TYPE"
    );
  }

  validateUserType(decoded.type);

  return decoded;
};

/*
|--------------------------------------------------------------------------
| Decode Without Verification
|--------------------------------------------------------------------------
*/

const decodeToken = (token) => {
  if (!token || typeof token !== "string") {
    return null;
  }

  return jwt.decode(token, {
    complete: true
  });
};

/*
|--------------------------------------------------------------------------
| Token Expiry
|--------------------------------------------------------------------------
*/

const getTokenExpiryDate = (token) => {
  const decoded = jwt.decode(token);

  if (!decoded || !decoded.exp) {
    throw new AppError(
      "Unable to determine token expiry",
      500,
      "TOKEN_EXPIRY_NOT_FOUND"
    );
  }

  return new Date(decoded.exp * 1000);
};

/*
|--------------------------------------------------------------------------
| Refresh Token Hashing
|--------------------------------------------------------------------------
| Database mein raw refresh token save nahi hoga.
*/

const hashRefreshToken = (token) => {
  if (!token || typeof token !== "string") {
    throw new AppError(
      "Refresh token is required for hashing",
      500,
      "REFRESH_TOKEN_REQUIRED"
    );
  }

  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
};

/*
|--------------------------------------------------------------------------
| Bearer Token Extraction
|--------------------------------------------------------------------------
*/

const extractBearerToken = (authorizationHeader) => {
  if (
    !authorizationHeader ||
    typeof authorizationHeader !== "string"
  ) {
    return null;
  }

  const [scheme, token] = authorizationHeader.trim().split(/\s+/);

  if (
    !scheme ||
    scheme.toLowerCase() !== "bearer" ||
    !token
  ) {
    return null;
  }

  return token;
};

module.exports = {
  SUPPORTED_USER_TYPES,
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken,
  getTokenExpiryDate,
  hashRefreshToken,
  extractBearerToken
};