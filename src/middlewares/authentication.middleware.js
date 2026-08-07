const {
  verifyAccessToken,
  extractBearerToken
} = require("../services/jwt.service");

const AppError = require("../utils/AppError");

/*
|--------------------------------------------------------------------------
| Supported Account Types
|--------------------------------------------------------------------------
*/

const SUPPORTED_ACCOUNT_TYPES = Object.freeze([
  "admin",
  "vendor",
  "driver",
  "user"
]);

/*
|--------------------------------------------------------------------------
| Build Authenticated Account Object
|--------------------------------------------------------------------------
*/

const buildAuthenticatedAccount = (decodedToken) => {
  return Object.freeze({
    id: decodedToken.sub,
    accountType: decodedToken.type,
    role: decodedToken.role || null,
    vendorId: decodedToken.vendor_id || null,
    permissions: Array.isArray(decodedToken.permissions)
      ? decodedToken.permissions
      : [],
    tokenId: decodedToken.jti || null,
    issuedAt: decodedToken.iat || null,
    expiresAt: decodedToken.exp || null
  });
};

/*
|--------------------------------------------------------------------------
| Extract Access Token
|--------------------------------------------------------------------------
*/

const getAccessTokenFromRequest = (req) => {
  const authorizationHeader = req.headers.authorization;

  const token = extractBearerToken(authorizationHeader);

  if (!token) {
    throw new AppError(
      "Authentication token is required",
      401,
      "TOKEN_REQUIRED"
    );
  }

  return token;
};

/*
|--------------------------------------------------------------------------
| Authenticate
|--------------------------------------------------------------------------
| Access token verify karke authenticated account req.auth aur req.user
| dono mein attach kiya jayega.
*/

const authenticate = (req, res, next) => {
  try {
    const accessToken = getAccessTokenFromRequest(req);

    const decodedToken = verifyAccessToken(accessToken);

    if (!SUPPORTED_ACCOUNT_TYPES.includes(decodedToken.type)) {
      throw new AppError(
        "Invalid authenticated account type",
        401,
        "INVALID_ACCOUNT_TYPE"
      );
    }

    const authenticatedAccount =
      buildAuthenticatedAccount(decodedToken);

    req.accessToken = accessToken;
    req.auth = authenticatedAccount;

    /*
    |--------------------------------------------------------------------------
    | Compatibility Alias
    |--------------------------------------------------------------------------
    | Existing aur future controllers req.user bhi use kar sakte hain.
    */

    req.user = authenticatedAccount;

    return next();
  } catch (error) {
    return next(error);
  }
};

/*
|--------------------------------------------------------------------------
| Optional Authentication
|--------------------------------------------------------------------------
| Public routes par token optional ho to:
| - token na ho: request continue
| - valid token ho: req.auth attach
| - invalid token ho: 401
*/

const optionalAuthenticate = (req, res, next) => {
  try {
    const authorizationHeader = req.headers.authorization;

    if (!authorizationHeader) {
      req.auth = null;
      req.user = null;

      return next();
    }

    const accessToken =
      extractBearerToken(authorizationHeader);

    if (!accessToken) {
      throw new AppError(
        "Authorization header must use Bearer token format",
        401,
        "INVALID_AUTHORIZATION_HEADER"
      );
    }

    const decodedToken = verifyAccessToken(accessToken);

    if (!SUPPORTED_ACCOUNT_TYPES.includes(decodedToken.type)) {
      throw new AppError(
        "Invalid authenticated account type",
        401,
        "INVALID_ACCOUNT_TYPE"
      );
    }

    const authenticatedAccount =
      buildAuthenticatedAccount(decodedToken);

    req.accessToken = accessToken;
    req.auth = authenticatedAccount;
    req.user = authenticatedAccount;

    return next();
  } catch (error) {
    return next(error);
  }
};

/*
|--------------------------------------------------------------------------
| Require Account Type
|--------------------------------------------------------------------------
| Example:
|
| router.get(
|   "/profile",
|   authenticate,
|   requireAccountType("vendor"),
|   controller
| );
|
| Multiple types:
|
| requireAccountType("admin", "vendor")
*/

const requireAccountType = (...allowedAccountTypes) => {
  const normalizedTypes = [
    ...new Set(
      allowedAccountTypes
        .flat()
        .filter((type) => typeof type === "string")
        .map((type) => type.trim().toLowerCase())
        .filter(Boolean)
    )
  ];

  if (normalizedTypes.length === 0) {
    throw new Error(
      "At least one allowed account type is required"
    );
  }

  const invalidTypes = normalizedTypes.filter(
    (type) => !SUPPORTED_ACCOUNT_TYPES.includes(type)
  );

  if (invalidTypes.length > 0) {
    throw new Error(
      `Unsupported account type configured: ${invalidTypes.join(", ")}`
    );
  }

  return (req, res, next) => {
    if (!req.auth) {
      return next(
        new AppError(
          "Authentication is required",
          401,
          "UNAUTHORIZED"
        )
      );
    }

    if (
      !normalizedTypes.includes(req.auth.accountType)
    ) {
      return next(
        new AppError(
          "You are not allowed to access this resource",
          403,
          "FORBIDDEN"
        )
      );
    }

    return next();
  };
};

/*
|--------------------------------------------------------------------------
| Require Same Vendor Scope
|--------------------------------------------------------------------------
| Vendor aur vendor ke driver ke liye common ownership validation.
| Route/controller req.resourceVendorId set kar sakta hai.
*/

const requireVendorScope = (req, res, next) => {
  if (!req.auth) {
    return next(
      new AppError(
        "Authentication is required",
        401,
        "UNAUTHORIZED"
      )
    );
  }

  if (req.auth.accountType === "admin") {
    return next();
  }

  const authenticatedVendorId =
    req.auth.accountType === "vendor"
      ? req.auth.id
      : req.auth.vendorId;

  const resourceVendorId =
    req.resourceVendorId ||
    req.params.vendorId ||
    req.body?.vendor_id ||
    null;

  if (!resourceVendorId) {
    return next(
      new AppError(
        "Vendor scope could not be determined",
        403,
        "VENDOR_SCOPE_REQUIRED"
      )
    );
  }

  if (
    String(authenticatedVendorId) !==
    String(resourceVendorId)
  ) {
    return next(
      new AppError(
        "You cannot access another vendor's data",
        403,
        "VENDOR_SCOPE_VIOLATION"
      )
    );
  }

  return next();
};

module.exports = {
  SUPPORTED_ACCOUNT_TYPES,
  authenticate,
  optionalAuthenticate,
  requireAccountType,
  requireVendorScope
};