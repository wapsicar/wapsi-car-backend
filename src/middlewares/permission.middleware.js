const AppError = require("../utils/AppError");

/*
|--------------------------------------------------------------------------
| Normalize Permission Keys
|--------------------------------------------------------------------------
*/

const normalizePermissions = (permissions = []) => {
  if (!Array.isArray(permissions)) {
    return [];
  }

  return [
    ...new Set(
      permissions
        .filter((permission) => typeof permission === "string")
        .map((permission) => permission.trim().toLowerCase())
        .filter(Boolean)
    )
  ];
};

/*
|--------------------------------------------------------------------------
| Get Authenticated Permissions
|--------------------------------------------------------------------------
*/

const getAuthenticatedPermissions = (req) => {
  if (!req.auth) {
    return [];
  }

  return normalizePermissions(req.auth.permissions);
};

/*
|--------------------------------------------------------------------------
| Super Admin Bypass
|--------------------------------------------------------------------------
*/

const isSuperAdmin = (req) => {
  return (
    req.auth?.accountType === "admin" &&
    String(req.auth?.role || "").trim().toLowerCase() === "super_admin"
  );
};

/*
|--------------------------------------------------------------------------
| Require Any Permission
|--------------------------------------------------------------------------
| User ke paas diye gaye permissions mein se kam az kam ek permission
| honi chahiye.
|
| Example:
|
| requireAnyPermission(
|   "vendors.view",
|   "vendors.manage"
| )
*/

const requireAnyPermission = (...requiredPermissions) => {
  const normalizedRequiredPermissions =
    normalizePermissions(requiredPermissions.flat());

  if (normalizedRequiredPermissions.length === 0) {
    throw new Error(
      "At least one required permission must be configured"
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

    if (isSuperAdmin(req)) {
      return next();
    }

    if (req.auth.accountType !== "admin") {
      return next(
        new AppError(
          "Permission-based access is available only to admin accounts",
          403,
          "ADMIN_ACCOUNT_REQUIRED"
        )
      );
    }

    const currentPermissions =
      getAuthenticatedPermissions(req);

    const hasPermission =
      normalizedRequiredPermissions.some((permission) =>
        currentPermissions.includes(permission)
      );

    if (!hasPermission) {
      return next(
        new AppError(
          "You do not have permission to perform this action",
          403,
          "PERMISSION_DENIED",
          {
            required_any: normalizedRequiredPermissions
          }
        )
      );
    }

    return next();
  };
};

/*
|--------------------------------------------------------------------------
| Require All Permissions
|--------------------------------------------------------------------------
| User ke paas tamam configured permissions honi chahiye.
|
| Example:
|
| requireAllPermissions(
|   "vendors.view",
|   "vendors.edit"
| )
*/

const requireAllPermissions = (...requiredPermissions) => {
  const normalizedRequiredPermissions =
    normalizePermissions(requiredPermissions.flat());

  if (normalizedRequiredPermissions.length === 0) {
    throw new Error(
      "At least one required permission must be configured"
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

    if (isSuperAdmin(req)) {
      return next();
    }

    if (req.auth.accountType !== "admin") {
      return next(
        new AppError(
          "Permission-based access is available only to admin accounts",
          403,
          "ADMIN_ACCOUNT_REQUIRED"
        )
      );
    }

    const currentPermissions =
      getAuthenticatedPermissions(req);

    const missingPermissions =
      normalizedRequiredPermissions.filter(
        (permission) =>
          !currentPermissions.includes(permission)
      );

    if (missingPermissions.length > 0) {
      return next(
        new AppError(
          "You do not have all required permissions",
          403,
          "PERMISSION_DENIED",
          {
            required_all: normalizedRequiredPermissions,
            missing: missingPermissions
          }
        )
      );
    }

    return next();
  };
};

/*
|--------------------------------------------------------------------------
| Require Module Action Permission
|--------------------------------------------------------------------------
| Standard format:
|
| module.action
|
| Example:
|
| requireModulePermission("vendors", "view")
| requireModulePermission("wallets", "credit")
| requireModulePermission("drivers", "approve")
*/

const requireModulePermission = (
  moduleName,
  actionName
) => {
  if (
    typeof moduleName !== "string" ||
    !moduleName.trim()
  ) {
    throw new Error(
      "Module name is required for permission middleware"
    );
  }

  if (
    typeof actionName !== "string" ||
    !actionName.trim()
  ) {
    throw new Error(
      "Action name is required for permission middleware"
    );
  }

  const permissionKey =
    `${moduleName.trim().toLowerCase()}.` +
    `${actionName.trim().toLowerCase()}`;

  return requireAnyPermission(permissionKey);
};

const requireAdminPermission = (moduleName, actionName) => {
  const adminPermission = requireModulePermission(moduleName, actionName);
  return (req, res, next) => req.auth?.accountType === "admin" ? adminPermission(req, res, next) : next();
};

/*
|--------------------------------------------------------------------------
| Require CRUD Permission
|--------------------------------------------------------------------------
| role_permissions table mein:
|
| can_view
| can_create
| can_edit
| can_delete
| can_approve
|
| fields hain. Token mein inko standard keys mein convert kiya jayega:
|
| vendors.view
| vendors.create
| vendors.edit
| vendors.delete
| vendors.approve
*/

const requireViewPermission = (moduleName) => {
  return requireModulePermission(moduleName, "view");
};

const requireCreatePermission = (moduleName) => {
  return requireModulePermission(moduleName, "create");
};

const requireEditPermission = (moduleName) => {
  return requireModulePermission(moduleName, "edit");
};

const requireDeletePermission = (moduleName) => {
  return requireModulePermission(moduleName, "delete");
};

const requireApprovePermission = (moduleName) => {
  return requireModulePermission(moduleName, "approve");
};

/*
|--------------------------------------------------------------------------
| Permission Check Without Middleware
|--------------------------------------------------------------------------
| Services/controllers mein optional checks ke liye.
*/

const hasPermission = (
  req,
  permissionKey
) => {
  if (!req.auth) {
    return false;
  }

  if (isSuperAdmin(req)) {
    return true;
  }

  if (
    typeof permissionKey !== "string" ||
    !permissionKey.trim()
  ) {
    return false;
  }

  const normalizedPermission =
    permissionKey.trim().toLowerCase();

  return getAuthenticatedPermissions(req).includes(
    normalizedPermission
  );
};

/*
|--------------------------------------------------------------------------
| Has Any Permission
|--------------------------------------------------------------------------
*/

const hasAnyPermission = (
  req,
  permissionKeys = []
) => {
  if (!req.auth) {
    return false;
  }

  if (isSuperAdmin(req)) {
    return true;
  }

  const normalizedPermissionKeys =
    normalizePermissions(permissionKeys);

  const currentPermissions =
    getAuthenticatedPermissions(req);

  return normalizedPermissionKeys.some(
    (permission) =>
      currentPermissions.includes(permission)
  );
};

/*
|--------------------------------------------------------------------------
| Has All Permissions
|--------------------------------------------------------------------------
*/

const hasAllPermissions = (
  req,
  permissionKeys = []
) => {
  if (!req.auth) {
    return false;
  }

  if (isSuperAdmin(req)) {
    return true;
  }

  const normalizedPermissionKeys =
    normalizePermissions(permissionKeys);

  const currentPermissions =
    getAuthenticatedPermissions(req);

  return normalizedPermissionKeys.every(
    (permission) =>
      currentPermissions.includes(permission)
  );
};

module.exports = {
  normalizePermissions,
  requireAnyPermission,
  requireAllPermissions,
  requireModulePermission,
  requireAdminPermission,
  requireViewPermission,
  requireCreatePermission,
  requireEditPermission,
  requireDeletePermission,
  requireApprovePermission,
  hasPermission,
  hasAnyPermission,
  hasAllPermissions
};
