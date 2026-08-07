const driverAuthService = require("../services/driverAuth.service");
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

  return req.socket?.remoteAddress || req.ip || null;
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
| Driver Login
|--------------------------------------------------------------------------
| POST /api/v1/driver/auth/login
*/

const login = asyncHandler(async (req, res) => {
  const result = await driverAuthService.login({
    identifier: req.body.identifier,
    password: req.body.password,
    deviceName: getDeviceName(req),
    ipAddress: getClientIp(req)
  });

  return ApiResponse.success(
    res,
    result,
    "Driver login successful",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Refresh Access Token
|--------------------------------------------------------------------------
| POST /api/v1/driver/auth/refresh-token
*/

const refreshToken = asyncHandler(async (req, res) => {
  const result = await driverAuthService.refreshAccessToken({
    refreshToken: req.body.refresh_token,
    deviceName: getDeviceName(req),
    ipAddress: getClientIp(req)
  });

  return ApiResponse.success(
    res,
    result,
    "Driver access token refreshed successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Get Current Driver
|--------------------------------------------------------------------------
| GET /api/v1/driver/auth/me
*/

const getCurrentDriver = asyncHandler(async (req, res) => {
  const driver = await driverAuthService.getCurrentDriver(
    req.auth.id
  );

  return ApiResponse.success(
    res,
    {
      driver
    },
    "Driver profile fetched successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Update Availability
|--------------------------------------------------------------------------
| PATCH /api/v1/driver/auth/availability
*/

const updateAvailability = asyncHandler(async (req, res) => {
  const driver = await driverAuthService.updateAvailability({
    driverId: req.auth.id,
    availabilityStatus: req.body.availability_status
  });

  return ApiResponse.success(
    res,
    {
      driver
    },
    "Driver availability updated successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Logout Current Device
|--------------------------------------------------------------------------
| POST /api/v1/driver/auth/logout
*/

const logout = asyncHandler(async (req, res) => {
  await driverAuthService.logout(
    req.body.refresh_token
  );

  return ApiResponse.success(
    res,
    null,
    "Driver logged out successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Logout All Devices
|--------------------------------------------------------------------------
| POST /api/v1/driver/auth/logout-all
*/

const logoutAll = asyncHandler(async (req, res) => {
  await driverAuthService.logoutAll(
    req.auth.id
  );

  return ApiResponse.success(
    res,
    null,
    "Driver logged out from all devices successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Change Password
|--------------------------------------------------------------------------
| POST /api/v1/driver/auth/change-password
*/

const changePassword = asyncHandler(async (req, res) => {
  await driverAuthService.changePassword({
    driverId: req.auth.id,
    currentPassword: req.body.current_password,
    newPassword: req.body.new_password,
    logoutOtherSessions:
      req.body.logout_other_devices
  });

  return ApiResponse.success(
    res,
    null,
    "Driver password changed successfully",
    200
  );
});

module.exports = {
  login,
  refreshToken,
  getCurrentDriver,
  updateAvailability,
  logout,
  logoutAll,
  changePassword
};