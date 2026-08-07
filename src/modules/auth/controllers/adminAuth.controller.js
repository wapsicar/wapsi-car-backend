const adminAuthService = require("../services/adminAuth.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");

/*
|--------------------------------------------------------------------------
| Request Helpers
|--------------------------------------------------------------------------
*/

const getClientIp = (req) => {
  return (
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req.socket?.remoteAddress ||
    req.ip ||
    null
  );
};

const getDeviceName = (req) => {
  return (
    req.body?.device_name ||
    req.headers["x-device-name"] ||
    req.headers["user-agent"] ||
    null
  );
};

/*
|--------------------------------------------------------------------------
| Admin Login
|--------------------------------------------------------------------------
| POST /api/v1/admin/auth/login
*/

const login = asyncHandler(async (req, res) => {
  const result = await adminAuthService.login({
    identifier: req.body.identifier,
    password: req.body.password,
    deviceName: getDeviceName(req),
    ipAddress: getClientIp(req)
  });

  return ApiResponse.success(
    res,
    result,
    "Admin login successful",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Refresh Access Token
|--------------------------------------------------------------------------
| POST /api/v1/admin/auth/refresh-token
*/

const refreshToken = asyncHandler(async (req, res) => {
  const result = await adminAuthService.refreshAccessToken({
    refreshToken: req.body.refresh_token,
    deviceName: getDeviceName(req),
    ipAddress: getClientIp(req)
  });

  return ApiResponse.success(
    res,
    result,
    "Access token refreshed successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Get Current Admin
|--------------------------------------------------------------------------
| GET /api/v1/admin/auth/me
*/

const getCurrentAdmin = asyncHandler(async (req, res) => {
  const admin = await adminAuthService.getCurrentAdmin(
    req.auth.id
  );

  return ApiResponse.success(
    res,
    {
      admin
    },
    "Admin profile fetched successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Logout Current Device
|--------------------------------------------------------------------------
| POST /api/v1/admin/auth/logout
*/

const logout = asyncHandler(async (req, res) => {
  await adminAuthService.logout(
    req.body.refresh_token
  );

  return ApiResponse.success(
    res,
    null,
    "Admin logged out successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Logout All Devices
|--------------------------------------------------------------------------
| POST /api/v1/admin/auth/logout-all
*/

const logoutAll = asyncHandler(async (req, res) => {
  await adminAuthService.logoutAll(
    req.auth.id
  );

  return ApiResponse.success(
    res,
    null,
    "Admin logged out from all devices successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Change Password
|--------------------------------------------------------------------------
| POST /api/v1/admin/auth/change-password
*/

const changePassword = asyncHandler(async (req, res) => {
  await adminAuthService.changePassword({
    adminId: req.auth.id,
    currentPassword: req.body.current_password,
    newPassword: req.body.new_password,
    logoutOtherSessions:
      req.body.logout_other_devices
  });

  return ApiResponse.success(
    res,
    null,
    "Admin password changed successfully",
    200
  );
});

module.exports = {
  login,
  refreshToken,
  getCurrentAdmin,
  logout,
  logoutAll,
  changePassword
};