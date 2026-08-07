const vendorAuthService = require("../services/vendorAuth.service");
const ApiResponse = require("../../../utils/apiResponse");
const asyncHandler = require("../../../utils/asyncHandler");

/*
|--------------------------------------------------------------------------
| Request Helpers
|--------------------------------------------------------------------------
*/

const getClientIp = (req) => {
  const forwardedFor = req.headers["x-forwarded-for"];

  if (typeof forwardedFor === "string" && forwardedFor.trim()) {
    return forwardedFor.split(",")[0].trim();
  }

  return (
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
| Vendor Login
|--------------------------------------------------------------------------
| POST /api/v1/vendor/auth/login
*/

const login = asyncHandler(async (req, res) => {
  const result = await vendorAuthService.login({
    identifier: req.body.identifier,
    password: req.body.password,
    deviceName: getDeviceName(req),
    ipAddress: getClientIp(req)
  });

  return ApiResponse.success(
    res,
    result,
    "Vendor login successful",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Refresh Access Token
|--------------------------------------------------------------------------
| POST /api/v1/vendor/auth/refresh-token
*/

const refreshToken = asyncHandler(async (req, res) => {
  const result =
    await vendorAuthService.refreshAccessToken({
      refreshToken: req.body.refresh_token,
      deviceName: getDeviceName(req),
      ipAddress: getClientIp(req)
    });

  return ApiResponse.success(
    res,
    result,
    "Vendor access token refreshed successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Get Current Vendor
|--------------------------------------------------------------------------
| GET /api/v1/vendor/auth/me
*/

const getCurrentVendor = asyncHandler(async (req, res) => {
  const result =
    await vendorAuthService.getCurrentVendor(
      req.auth.id
    );

  return ApiResponse.success(
    res,
    result,
    "Vendor profile fetched successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Logout Current Device
|--------------------------------------------------------------------------
| POST /api/v1/vendor/auth/logout
*/

const logout = asyncHandler(async (req, res) => {
  await vendorAuthService.logout(
    req.body.refresh_token
  );

  return ApiResponse.success(
    res,
    null,
    "Vendor logged out successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Logout All Devices
|--------------------------------------------------------------------------
| POST /api/v1/vendor/auth/logout-all
*/

const logoutAll = asyncHandler(async (req, res) => {
  await vendorAuthService.logoutAll(
    req.auth.id
  );

  return ApiResponse.success(
    res,
    null,
    "Vendor logged out from all devices successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Change Password
|--------------------------------------------------------------------------
| POST /api/v1/vendor/auth/change-password
*/

const changePassword = asyncHandler(async (req, res) => {
  await vendorAuthService.changePassword({
    vendorId: req.auth.id,
    currentPassword: req.body.current_password,
    newPassword: req.body.new_password,
    logoutOtherSessions:
      req.body.logout_other_devices
  });

  return ApiResponse.success(
    res,
    null,
    "Vendor password changed successfully",
    200
  );
});

module.exports = {
  login,
  refreshToken,
  getCurrentVendor,
  logout,
  logoutAll,
  changePassword
};