const AppError = require("../utils/AppError");

/*
|--------------------------------------------------------------------------
| Normalize Values
|--------------------------------------------------------------------------
*/

const normalizeStringList = (values = []) => {
  return [
    ...new Set(
      values
        .flat()
        .filter((value) => typeof value === "string")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean)
    )
  ];
};

/*
|--------------------------------------------------------------------------
| Require Role
|--------------------------------------------------------------------------
| Example:
|
| requireRole("super_admin")
|
| requireRole("super_admin", "operations_admin")
*/

const requireRole = (...allowedRoles) => {
  const normalizedRoles = normalizeStringList(allowedRoles);

  if (normalizedRoles.length === 0) {
    throw new Error("At least one allowed role is required");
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

    if (req.auth.accountType !== "admin") {
      return next(
        new AppError(
          "This resource is available only to admin accounts",
          403,
          "ADMIN_ACCOUNT_REQUIRED"
        )
      );
    }

    const currentRole =
      typeof req.auth.role === "string"
        ? req.auth.role.trim().toLowerCase()
        : null;

    if (!currentRole) {
      return next(
        new AppError(
          "Admin role is missing from authentication token",
          403,
          "ROLE_NOT_ASSIGNED"
        )
      );
    }

    if (!normalizedRoles.includes(currentRole)) {
      return next(
        new AppError(
          "Your role is not allowed to perform this action",
          403,
          "ROLE_FORBIDDEN"
        )
      );
    }

    return next();
  };
};

/*
|--------------------------------------------------------------------------
| Require Any Role
|--------------------------------------------------------------------------
| Alias for readability where multiple roles are allowed.
*/

const requireAnyRole = (...allowedRoles) => {
  return requireRole(...allowedRoles);
};

/*
|--------------------------------------------------------------------------
| Require Super Admin
|--------------------------------------------------------------------------
*/

const requireSuperAdmin = (req, res, next) => {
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
    req.auth.accountType !== "admin" ||
    String(req.auth.role || "").toLowerCase() !== "super_admin"
  ) {
    return next(
      new AppError(
        "Super admin access is required",
        403,
        "SUPER_ADMIN_REQUIRED"
      )
    );
  }

  return next();
};

/*
|--------------------------------------------------------------------------
| Require Account Ownership
|--------------------------------------------------------------------------
| User apna record access kare.
| Driver apna record access kare.
| Vendor apna record access kare.
|
| Example:
|
| requireOwnership({
|   paramName: "id",
|   allowedAccountTypes: ["user"],
|   allowAdmin: true
| })
*/

const requireOwnership = ({
  paramName = "id",
  bodyField = null,
  queryField = null,
  allowedAccountTypes = [],
  allowAdmin = true
} = {}) => {
  const normalizedAccountTypes =
    normalizeStringList(allowedAccountTypes);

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
      allowAdmin &&
      req.auth.accountType === "admin"
    ) {
      return next();
    }

    if (
      normalizedAccountTypes.length > 0 &&
      !normalizedAccountTypes.includes(
        req.auth.accountType
      )
    ) {
      return next(
        new AppError(
          "Your account type is not allowed to access this resource",
          403,
          "ACCOUNT_TYPE_FORBIDDEN"
        )
      );
    }

    const resourceId =
      req.params?.[paramName] ??
      (bodyField ? req.body?.[bodyField] : null) ??
      (queryField ? req.query?.[queryField] : null);

    if (
      resourceId === undefined ||
      resourceId === null ||
      resourceId === ""
    ) {
      return next(
        new AppError(
          "Resource ownership could not be determined",
          403,
          "OWNERSHIP_CONTEXT_REQUIRED"
        )
      );
    }

    if (String(resourceId) !== String(req.auth.id)) {
      return next(
        new AppError(
          "You cannot access another account's data",
          403,
          "RESOURCE_OWNERSHIP_VIOLATION"
        )
      );
    }

    return next();
  };
};

/*
|--------------------------------------------------------------------------
| Require Vendor Ownership
|--------------------------------------------------------------------------
| Vendor apna data access kare.
| Driver apne vendor ka data access kare.
| Admin ko bypass mil sakta hai.
|
| Important:
| Vendor ID request body se blindly trust nahi karna.
| Resource vendor ID repository/service lookup ke baad
| req.resourceVendorId mein set karna preferred hai.
*/

const requireVendorOwnership = ({
  paramName = "vendorId",
  bodyField = null,
  queryField = null,
  allowAdmin = true
} = {}) => {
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
      allowAdmin &&
      req.auth.accountType === "admin"
    ) {
      return next();
    }

    if (
      !["vendor", "driver"].includes(
        req.auth.accountType
      )
    ) {
      return next(
        new AppError(
          "Vendor scoped access is required",
          403,
          "VENDOR_ACCOUNT_REQUIRED"
        )
      );
    }

    const authenticatedVendorId =
      req.auth.accountType === "vendor"
        ? req.auth.id
        : req.auth.vendorId;

    if (!authenticatedVendorId) {
      return next(
        new AppError(
          "Authenticated vendor scope is missing",
          403,
          "VENDOR_SCOPE_MISSING"
        )
      );
    }

    const resourceVendorId =
      req.resourceVendorId ??
      req.params?.[paramName] ??
      (bodyField ? req.body?.[bodyField] : null) ??
      (queryField ? req.query?.[queryField] : null);

    if (
      resourceVendorId === undefined ||
      resourceVendorId === null ||
      resourceVendorId === ""
    ) {
      return next(
        new AppError(
          "Resource vendor scope could not be determined",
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
};

/*
|--------------------------------------------------------------------------
| Require One of Account Types
|--------------------------------------------------------------------------
| Authentication middleware ke requireAccountType jaisa helper,
| lekin authorization file mein reusable access rule ke liye.
*/

const allowAccountTypes = (...accountTypes) => {
  const normalizedAccountTypes =
    normalizeStringList(accountTypes);

  if (normalizedAccountTypes.length === 0) {
    throw new Error(
      "At least one account type is required"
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
      !normalizedAccountTypes.includes(
        req.auth.accountType
      )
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

module.exports = {
  requireRole,
  requireAnyRole,
  requireSuperAdmin,
  requireOwnership,
  requireVendorOwnership,
  allowAccountTypes
};