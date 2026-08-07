const adminAuthRepository = require("../repositories/adminAuth.repository");

const {
  comparePassword,
  hashPassword,
  needsRehash,
  validatePasswordStrength
} = require("../../../services/password.service");

const {
  generateAccessToken
} = require("../../../services/jwt.service");

const {
  createRefreshToken,
  validateRefreshToken,
  logoutCurrentDevice,
  logoutAllDevices
} = require("../../../services/refreshToken.service");

const AppError = require("../../../utils/AppError");

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

const sanitizeAdmin = (admin) => {
  if (!admin) {
    return null;
  }

  return {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    mobile: admin.mobile,
    role_id: admin.role_id,
    role_name: admin.role_name,
    status: admin.status,
    last_login_at: admin.last_login_at,
    permissions: admin.permissions || []
  };
};

const validateAdminAccountStatus = (admin) => {
  if (!admin) {
    throw new AppError(
      "Invalid email/mobile or password",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  if (admin.status === "blocked") {
    throw new AppError(
      "Admin account is blocked",
      403,
      "ACCOUNT_BLOCKED"
    );
  }

  if (admin.status !== "active") {
    throw new AppError(
      "Admin account is not active",
      403,
      "ACCOUNT_NOT_ACTIVE"
    );
  }

  if (admin.role_status !== "active") {
    throw new AppError(
      "Admin role is not active",
      403,
      "ROLE_NOT_ACTIVE"
    );
  }
};

/*
|--------------------------------------------------------------------------
| Login
|--------------------------------------------------------------------------
*/

const login = async ({
  identifier,
  password,
  deviceName = null,
  ipAddress = null
}) => {
  const admin =
    await adminAuthRepository.findByLoginIdentifier(
      identifier
    );

  validateAdminAccountStatus(admin);

  const passwordMatched = await comparePassword(
    password,
    admin.password_hash
  );

  if (!passwordMatched) {
    throw new AppError(
      "Invalid email/mobile or password",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  const permissions =
    await adminAuthRepository.getPermissionsByRoleId(
      admin.role_id
    );

  if (needsRehash(admin.password_hash)) {
    const rehashedPassword = await hashPassword(password);

    await adminAuthRepository.updatePasswordHash({
      adminId: admin.id,
      passwordHash: rehashedPassword
    });
  }

  const accessToken = generateAccessToken({
    id: admin.id,
    userType: "admin",
    role: admin.role_name,
    permissions
  });

  const refreshToken = await createRefreshToken({
    userType: "admin",
    userId: admin.id,
    deviceName,
    ipAddress
  });

  await adminAuthRepository.updateLastLogin(admin.id);

  return {
    admin: sanitizeAdmin({
      ...admin,
      permissions,
      last_login_at: new Date()
    }),
    tokens: {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: "Bearer"
    }
  };
};

/*
|--------------------------------------------------------------------------
| Refresh Access Token
|--------------------------------------------------------------------------
*/

const refreshAccessToken = async ({
  refreshToken,
  deviceName = null,
  ipAddress = null
}) => {
  const {
    decoded,
    tokenHash
  } = await validateRefreshToken(refreshToken);

  if (decoded.type !== "admin") {
    throw new AppError(
      "Refresh token does not belong to an admin account",
      401,
      "INVALID_REFRESH_TOKEN_TYPE"
    );
  }

  const admin =
    await adminAuthRepository.findActiveById(
      decoded.sub
    );

  validateAdminAccountStatus(admin);

  const permissions =
    await adminAuthRepository.getPermissionsByRoleId(
      admin.role_id
    );

  const accessToken = generateAccessToken({
    id: admin.id,
    userType: "admin",
    role: admin.role_name,
    permissions
  });

  /*
  |--------------------------------------------------------------------------
  | Refresh Token Rotation
  |--------------------------------------------------------------------------
  | Purana refresh token revoke hoga aur naya token create hoga.
  */

  await logoutCurrentDevice(refreshToken);

  const newRefreshToken = await createRefreshToken({
    userType: "admin",
    userId: admin.id,
    deviceName:
      deviceName ||
      decoded.device_name ||
      null,
    ipAddress
  });

  return {
    admin: sanitizeAdmin({
      ...admin,
      permissions
    }),
    tokens: {
      access_token: accessToken,
      refresh_token: newRefreshToken,
      token_type: "Bearer"
    },
    rotated_token_hash: tokenHash
  };
};

/*
|--------------------------------------------------------------------------
| Get Current Admin
|--------------------------------------------------------------------------
*/

const getCurrentAdmin = async (adminId) => {
  const admin =
    await adminAuthRepository.getAuthenticationProfile(
      adminId
    );

  validateAdminAccountStatus(admin);

  return sanitizeAdmin(admin);
};

/*
|--------------------------------------------------------------------------
| Logout Current Device
|--------------------------------------------------------------------------
*/

const logout = async (refreshToken) => {
  if (!refreshToken) {
    throw new AppError(
      "Refresh token is required",
      422,
      "REFRESH_TOKEN_REQUIRED"
    );
  }

  await logoutCurrentDevice(refreshToken);

  return true;
};

/*
|--------------------------------------------------------------------------
| Logout All Devices
|--------------------------------------------------------------------------
*/

const logoutAll = async (adminId) => {
  await logoutAllDevices({
    userType: "admin",
    userId: adminId
  });

  return true;
};

/*
|--------------------------------------------------------------------------
| Change Password
|--------------------------------------------------------------------------
*/

const changePassword = async ({
  adminId,
  currentPassword,
  newPassword,
  logoutOtherSessions = true
}) => {
  const admin =
    await adminAuthRepository.findById(adminId);

  if (!admin) {
    throw new AppError(
      "Admin account not found",
      404,
      "ADMIN_NOT_FOUND"
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Password Hash Required
  |--------------------------------------------------------------------------
  | findById password_hash return nahi karti, isliye secure lookup login
  | identifier ke through karte hain.
  */

  const adminWithPassword =
    await adminAuthRepository.findByEmail(
      admin.email
    );

  const currentPasswordMatched =
    await comparePassword(
      currentPassword,
      adminWithPassword.password_hash
    );

  if (!currentPasswordMatched) {
    throw new AppError(
      "Current password is incorrect",
      401,
      "INVALID_CURRENT_PASSWORD"
    );
  }

  const samePassword = await comparePassword(
    newPassword,
    adminWithPassword.password_hash
  );

  if (samePassword) {
    throw new AppError(
      "New password must be different from current password",
      422,
      "PASSWORD_NOT_CHANGED"
    );
  }

  validatePasswordStrength(newPassword);

  const newPasswordHash = await hashPassword(
    newPassword
  );

  await adminAuthRepository.updatePasswordHash({
    adminId,
    passwordHash: newPasswordHash
  });

  if (logoutOtherSessions) {
    await logoutAllDevices({
      userType: "admin",
      userId: adminId
    });
  }

  return true;
};

module.exports = {
  login,
  refreshAccessToken,
  getCurrentAdmin,
  logout,
  logoutAll,
  changePassword
};