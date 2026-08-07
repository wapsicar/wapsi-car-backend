const userAuthService = require("../services/userAuth.service");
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
| Register User
|--------------------------------------------------------------------------
| POST /api/v1/user/auth/register
*/

const register = asyncHandler(async (req, res) => {
  const result = await userAuthService.register({
    fullName: req.body.full_name,
    mobile: req.body.mobile,
    email: req.body.email || null,
    password: req.body.password
  });

  return ApiResponse.created(
    res,
    result,
    "User registered successfully. Please verify your mobile number."
  );
});

/*
|--------------------------------------------------------------------------
| User Login
|--------------------------------------------------------------------------
| POST /api/v1/user/auth/login
*/

const login = asyncHandler(async (req, res) => {
  const result = await userAuthService.login({
    identifier: req.body.identifier,
    password: req.body.password,
    deviceName: getDeviceName(req),
    ipAddress: getClientIp(req)
  });

  return ApiResponse.success(
    res,
    result,
    "User login successful",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Send OTP
|--------------------------------------------------------------------------
| POST /api/v1/user/auth/send-otp
*/

const sendOtp = asyncHandler(async (req, res) => {
  const result = await userAuthService.sendOtp({
    mobile: req.body.mobile,
    purpose: req.body.purpose
  });

  return ApiResponse.success(
    res,
    result,
    "OTP sent successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Verify OTP
|--------------------------------------------------------------------------
| POST /api/v1/user/auth/verify-otp
*/

const verifyOtp = asyncHandler(async (req, res) => {
  const result = await userAuthService.verifyOtp({
    mobile: req.body.mobile,
    purpose: req.body.purpose,
    code: req.body.code,
    deviceName: getDeviceName(req),
    ipAddress: getClientIp(req)
  });

  return ApiResponse.success(
    res,
    result,
    "OTP verified successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Refresh Access Token
|--------------------------------------------------------------------------
| POST /api/v1/user/auth/refresh-token
*/

const refreshToken = asyncHandler(async (req, res) => {
  const result = await userAuthService.refreshAccessToken({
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
| Get Current User
|--------------------------------------------------------------------------
| GET /api/v1/user/auth/me
*/

const getCurrentUser = asyncHandler(async (req, res) => {
  const user = await userAuthService.getCurrentUser(
    req.auth.id
  );

  return ApiResponse.success(
    res,
    {
      user
    },
    "User profile fetched successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Logout Current Device
|--------------------------------------------------------------------------
| POST /api/v1/user/auth/logout
*/

const logout = asyncHandler(async (req, res) => {
  await userAuthService.logout(
    req.body.refresh_token
  );

  return ApiResponse.success(
    res,
    null,
    "User logged out successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Logout All Devices
|--------------------------------------------------------------------------
| POST /api/v1/user/auth/logout-all
*/

const logoutAll = asyncHandler(async (req, res) => {
  await userAuthService.logoutAll(
    req.auth.id
  );

  return ApiResponse.success(
    res,
    null,
    "User logged out from all devices successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Change Password
|--------------------------------------------------------------------------
| POST /api/v1/user/auth/change-password
*/

const changePassword = asyncHandler(async (req, res) => {
  await userAuthService.changePassword({
    userId: req.auth.id,
    currentPassword: req.body.current_password,
    newPassword: req.body.new_password,
    logoutOtherSessions:
      req.body.logout_other_devices
  });

  return ApiResponse.success(
    res,
    null,
    "User password changed successfully",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Reset Forgotten Password
|--------------------------------------------------------------------------
| POST /api/v1/user/auth/reset-password
*/

const resetPassword = asyncHandler(async (req, res) => {
  await userAuthService.resetPassword({
    mobile: req.body.mobile,
    otp: req.body.otp,
    newPassword: req.body.new_password
  });

  return ApiResponse.success(
    res,
    null,
    "Password reset successfully. Please login with your new password.",
    200
  );
});

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  register,
  login,
  sendOtp,
  verifyOtp,
  refreshToken,
  getCurrentUser,
  logout,
  logoutAll,
  changePassword,
  resetPassword
};