const driverAuthRepository = require("../repositories/driverAuth.repository");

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
| Sanitize Driver
|--------------------------------------------------------------------------
*/

const sanitizeDriver = (driver) => {
  if (!driver) {
    return null;
  }

  return {
    id: driver.id,
    vendor_id: driver.vendor_id,

    full_name: driver.full_name,
    father_name: driver.father_name,

    mobile: driver.mobile,
    email: driver.email,

    cnic: driver.cnic,

    driving_licence_number:
      driver.driving_licence_number,

    city_id: driver.city_id,
    city_name: driver.city_name,
    province_name: driver.province_name,

    profile_image_url:
      driver.profile_image_url,

    status: driver.status,

    availability_status:
      driver.availability_status,

    approved_at: driver.approved_at,

    last_login_at:
      driver.last_login_at,

    vendor: {
      id: driver.vendor_id,
      vendor_name: driver.vendor_name,
      owner_name:
        driver.vendor_owner_name,
      mobile: driver.vendor_mobile,
      email: driver.vendor_email
    },

    documents:
      driver.documents || [],

    active_assignment:
      driver.active_assignment || null
  };
};

/*
|--------------------------------------------------------------------------
| Validate Driver Status
|--------------------------------------------------------------------------
*/

const validateDriverStatus = (driver) => {

  if (!driver) {
    throw new AppError(
      "Invalid email/mobile or password",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  if (driver.vendor_status !== "active") {
    throw new AppError(
      "Vendor account is not active",
      403,
      "VENDOR_NOT_ACTIVE"
    );
  }

  switch (driver.status) {

    case "pending":
      throw new AppError(
        "Driver account is pending approval",
        403,
        "DRIVER_PENDING_APPROVAL"
      );

    case "rejected":
      throw new AppError(
        "Driver account has been rejected",
        403,
        "DRIVER_REJECTED"
      );

    case "blocked":
      throw new AppError(
        "Driver account is blocked",
        403,
        "DRIVER_BLOCKED"
      );

    case "approved":
      return true;

    default:
      throw new AppError(
        "Driver account is inactive",
        403,
        "DRIVER_NOT_ACTIVE"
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

  const driver =
    await driverAuthRepository.findByLoginIdentifier(
      identifier
    );

  validateDriverStatus(driver);

  const passwordMatched =
    await comparePassword(
      password,
      driver.password_hash
    );

  if (!passwordMatched) {
    throw new AppError(
      "Invalid email/mobile or password",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  if (needsRehash(driver.password_hash)) {

    const newHash =
      await hashPassword(password);

    await driverAuthRepository.updatePasswordHash({
      driverId: driver.id,
      passwordHash: newHash
    });

  }

  const accessToken =
    generateAccessToken({

      id: driver.id,

      userType: "driver",

      role: "driver",

      vendorId: driver.vendor_id,

      permissions: []

    });

  const refreshToken =
    await createRefreshToken({

      userType: "driver",

      userId: driver.id,

      deviceName,

      ipAddress

    });

  await driverAuthRepository.updateLastLogin(
    driver.id
  );

  const profile =
    await driverAuthRepository.getCompleteProfile(
      driver.id
    );

  return {

    driver: sanitizeDriver(profile),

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
  const { decoded } =
    await validateRefreshToken(refreshToken);

  if (decoded.type !== "driver") {
    throw new AppError(
      "Refresh token does not belong to a driver account",
      401,
      "INVALID_REFRESH_TOKEN_TYPE"
    );
  }

  const driver =
    await driverAuthRepository.findActiveById(
      decoded.sub
    );

  validateDriverStatus(driver);

  const accessToken =
    generateAccessToken({
      id: driver.id,
      userType: "driver",
      role: "driver",
      vendorId: driver.vendor_id,
      permissions: []
    });

  await logoutCurrentDevice(refreshToken);

  const newRefreshToken =
    await createRefreshToken({
      userType: "driver",
      userId: driver.id,
      deviceName:
        deviceName ||
        decoded.device_name ||
        null,
      ipAddress
    });

  return {
    driver: sanitizeDriver(driver),
    tokens: {
      access_token: accessToken,
      refresh_token: newRefreshToken,
      token_type: "Bearer"
    }
  };
};

/*
|--------------------------------------------------------------------------
| Get Current Driver
|--------------------------------------------------------------------------
*/

const getCurrentDriver = async (driverId) => {
  const driver =
    await driverAuthRepository.getCompleteProfile(
      driverId
    );

  if (!driver) {
    throw new AppError(
      "Driver account not found",
      404,
      "DRIVER_NOT_FOUND"
    );
  }

  validateDriverStatus(driver);

  return sanitizeDriver(driver);
};

/*
|--------------------------------------------------------------------------
| Update Availability Status
|--------------------------------------------------------------------------
*/

const updateAvailability = async ({
  driverId,
  availabilityStatus
}) => {
  const driver =
    await driverAuthRepository.findById(
      driverId
    );

  if (!driver) {
    throw new AppError(
      "Driver account not found",
      404,
      "DRIVER_NOT_FOUND"
    );
  }

  validateDriverStatus(driver);

  if (availabilityStatus === "blocked") {
    throw new AppError(
      "Driver cannot set blocked status manually",
      403,
      "INVALID_AVAILABILITY_STATUS"
    );
  }

  const activeAssignment =
    await driverAuthRepository.getActiveAssignment(
      driverId
    );

  if (
    availabilityStatus === "available" &&
    activeAssignment
  ) {
    throw new AppError(
      "Driver cannot become available while an active ride exists",
      409,
      "DRIVER_HAS_ACTIVE_RIDE"
    );
  }

  if (
    availabilityStatus === "offline" &&
    activeAssignment
  ) {
    throw new AppError(
      "Driver cannot go offline while an active ride exists",
      409,
      "DRIVER_HAS_ACTIVE_RIDE"
    );
  }

  const updated =
    await driverAuthRepository.updateAvailabilityStatus({
      driverId,
      availabilityStatus
    });

  if (!updated) {
    throw new AppError(
      "Driver availability status could not be updated",
      500,
      "DRIVER_AVAILABILITY_UPDATE_FAILED"
    );
  }

  const updatedDriver =
    await driverAuthRepository.getCompleteProfile(
      driverId
    );

  return sanitizeDriver(updatedDriver);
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

const logoutAll = async (driverId) => {
  await logoutAllDevices({
    userType: "driver",
    userId: driverId
  });

  return true;
};

/*
|--------------------------------------------------------------------------
| Change Password
|--------------------------------------------------------------------------
*/

const changePassword = async ({
  driverId,
  currentPassword,
  newPassword,
  logoutOtherSessions = true
}) => {
  const driver =
    await driverAuthRepository.findById(driverId);

  if (!driver) {
    throw new AppError(
      "Driver account not found",
      404,
      "DRIVER_NOT_FOUND"
    );
  }

  validateDriverStatus(driver);

  const currentPasswordMatched =
    await comparePassword(
      currentPassword,
      driver.password_hash
    );

  if (!currentPasswordMatched) {
    throw new AppError(
      "Current password is incorrect",
      401,
      "INVALID_CURRENT_PASSWORD"
    );
  }

  const samePassword =
    await comparePassword(
      newPassword,
      driver.password_hash
    );

  if (samePassword) {
    throw new AppError(
      "New password must be different from current password",
      422,
      "PASSWORD_NOT_CHANGED"
    );
  }

  validatePasswordStrength(newPassword);

  const newPasswordHash =
    await hashPassword(newPassword);

  const updated =
    await driverAuthRepository.updatePasswordHash({
      driverId,
      passwordHash: newPasswordHash
    });

  if (!updated) {
    throw new AppError(
      "Driver password could not be updated",
      500,
      "PASSWORD_UPDATE_FAILED"
    );
  }

  if (logoutOtherSessions) {
    await logoutAllDevices({
      userType: "driver",
      userId: driverId
    });
  }

  return true;
};

/*
|--------------------------------------------------------------------------
| Final Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  login,
  refreshAccessToken,
  getCurrentDriver,
  updateAvailability,
  logout,
  logoutAll,
  changePassword
};