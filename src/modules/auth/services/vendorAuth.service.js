const vendorAuthRepository = require(
  "../repositories/vendorAuth.repository"
);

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
| Sanitize Vendor
|--------------------------------------------------------------------------
| Password hash aur sensitive internal fields response mein nahi jayenge.
*/

const sanitizeVendor = (vendor) => {
  if (!vendor) {
    return null;
  }

  return {
    id: vendor.id,
    vendor_name: vendor.vendor_name,
    owner_name: vendor.owner_name,
    mobile: vendor.mobile,
    alternate_mobile: vendor.alternate_mobile,
    email: vendor.email,
    cnic: vendor.cnic,
    ntn: vendor.ntn,
    address: vendor.address,
    city_id: vendor.city_id,
    city_name: vendor.city_name,
    province_name: vendor.province_name,
    logo_url: vendor.logo_url,
    commission_percentage:
      Number(vendor.commission_percentage || 0),
    minimum_wallet_balance:
      Number(vendor.minimum_wallet_balance || 0),
    status: vendor.status,
    approved_at: vendor.approved_at,
    last_login_at: vendor.last_login_at,
    wallet: {
      id: vendor.wallet_id || null,
      balance: Number(vendor.wallet_balance || 0),
      total_credit: Number(
        vendor.wallet_total_credit || 0
      ),
      total_debit: Number(
        vendor.wallet_total_debit || 0
      ),
      status: vendor.wallet_status || null
    },
    services: Array.isArray(vendor.services)
      ? vendor.services
      : [],
    service_cities: Array.isArray(
      vendor.service_cities
    )
      ? vendor.service_cities
      : [],
    vehicle_types: Array.isArray(
      vendor.vehicle_types
    )
      ? vendor.vehicle_types
      : []
  };
};

/*
|--------------------------------------------------------------------------
| Validate Vendor Status
|--------------------------------------------------------------------------
*/

const validateVendorAccountStatus = (vendor) => {
  if (!vendor) {
    throw new AppError(
      "Invalid email/mobile or password",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  if (vendor.status === "pending") {
    throw new AppError(
      "Vendor account is pending approval",
      403,
      "VENDOR_PENDING_APPROVAL"
    );
  }

  if (vendor.status === "rejected") {
    throw new AppError(
      "Vendor account has been rejected",
      403,
      "VENDOR_REJECTED"
    );
  }

  if (vendor.status === "blocked") {
    throw new AppError(
      "Vendor account is blocked",
      403,
      "ACCOUNT_BLOCKED"
    );
  }

  if (vendor.status === "inactive") {
    throw new AppError(
      "Vendor account is inactive",
      403,
      "ACCOUNT_INACTIVE"
    );
  }

  if (vendor.status !== "active") {
    throw new AppError(
      "Vendor account is not active",
      403,
      "VENDOR_NOT_ACTIVE"
    );
  }
};

/*
|--------------------------------------------------------------------------
| Validate Vendor Wallet
|--------------------------------------------------------------------------
| Login ko wallet balance ki wajah se block nahi karna.
| Sirf wallet status response mein diya jayega.
*/

const getVendorWarnings = (vendor) => {
  const warnings = [];

  if (!vendor.wallet_id) {
    warnings.push({
      code: "VENDOR_WALLET_NOT_CREATED",
      message: "Vendor wallet has not been created yet"
    });

    return warnings;
  }

  if (vendor.wallet_status !== "active") {
    warnings.push({
      code: "VENDOR_WALLET_NOT_ACTIVE",
      message: "Vendor wallet is not active"
    });
  }

  const walletBalance = Number(
    vendor.wallet_balance || 0
  );

  const minimumWalletBalance = Number(
    vendor.minimum_wallet_balance || 0
  );

  if (walletBalance < minimumWalletBalance) {
    warnings.push({
      code: "LOW_WALLET_BALANCE",
      message:
        "Vendor wallet balance is below the configured minimum",
      current_balance: walletBalance,
      minimum_balance: minimumWalletBalance
    });
  }

  return warnings;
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
  const vendor =
    await vendorAuthRepository.findByLoginIdentifier(
      identifier
    );

  validateVendorAccountStatus(vendor);

  const passwordMatched = await comparePassword(
    password,
    vendor.password_hash
  );

  if (!passwordMatched) {
    throw new AppError(
      "Invalid email/mobile or password",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  if (needsRehash(vendor.password_hash)) {
    const newPasswordHash = await hashPassword(
      password
    );

    await vendorAuthRepository.updatePasswordHash({
      vendorId: vendor.id,
      passwordHash: newPasswordHash
    });
  }

  const [
    services,
    serviceCities,
    vehicleTypes
  ] = await Promise.all([
    vendorAuthRepository.getServices(vendor.id),
    vendorAuthRepository.getServiceCities(
      vendor.id
    ),
    vendorAuthRepository.getVehicleTypes(
      vendor.id
    )
  ]);

  const accessToken = generateAccessToken({
    id: vendor.id,
    userType: "vendor",
    role: "vendor",
    vendorId: vendor.id,
    permissions: []
  });

  const refreshToken = await createRefreshToken({
    userType: "vendor",
    userId: vendor.id,
    deviceName,
    ipAddress
  });

  await vendorAuthRepository.updateLastLogin(
    vendor.id
  );

  const completeVendor = {
    ...vendor,
    services,
    service_cities: serviceCities,
    vehicle_types: vehicleTypes,
    last_login_at: new Date()
  };

  return {
    vendor: sanitizeVendor(completeVendor),
    warnings: getVendorWarnings(vendor),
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

  if (decoded.type !== "vendor") {
    throw new AppError(
      "Refresh token does not belong to a vendor account",
      401,
      "INVALID_REFRESH_TOKEN_TYPE"
    );
  }

  const vendor =
    await vendorAuthRepository.findActiveById(
      decoded.sub
    );

  validateVendorAccountStatus(vendor);

  const accessToken = generateAccessToken({
    id: vendor.id,
    userType: "vendor",
    role: "vendor",
    vendorId: vendor.id,
    permissions: []
  });

  /*
  |--------------------------------------------------------------------------
  | Refresh Token Rotation
  |--------------------------------------------------------------------------
  */

  await logoutCurrentDevice(refreshToken);

  const newRefreshToken = await createRefreshToken({
    userType: "vendor",
    userId: vendor.id,
    deviceName:
      deviceName ||
      decoded.device_name ||
      null,
    ipAddress
  });

  return {
    vendor: sanitizeVendor(vendor),
    warnings: getVendorWarnings(vendor),
    tokens: {
      access_token: accessToken,
      refresh_token: newRefreshToken,
      token_type: "Bearer"
    }
  };
};

/*
|--------------------------------------------------------------------------
| Get Current Vendor
|--------------------------------------------------------------------------
*/

const getCurrentVendor = async (vendorId) => {
  const vendor =
    await vendorAuthRepository.getCompleteProfile(
      vendorId
    );

  if (!vendor) {
    throw new AppError(
      "Vendor account not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  validateVendorAccountStatus(vendor);

  return {
    vendor: sanitizeVendor(vendor),
    warnings: getVendorWarnings(vendor)
  };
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

const logoutAll = async (vendorId) => {
  await logoutAllDevices({
    userType: "vendor",
    userId: vendorId
  });

  return true;
};

/*
|--------------------------------------------------------------------------
| Change Password
|--------------------------------------------------------------------------
*/

const changePassword = async ({
  vendorId,
  currentPassword,
  newPassword,
  logoutOtherSessions = true
}) => {
  const vendor =
    await vendorAuthRepository.findById(vendorId);

  if (!vendor) {
    throw new AppError(
      "Vendor account not found",
      404,
      "VENDOR_NOT_FOUND"
    );
  }

  validateVendorAccountStatus(vendor);

  const currentPasswordMatched =
    await comparePassword(
      currentPassword,
      vendor.password_hash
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
    vendor.password_hash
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

  const updated =
    await vendorAuthRepository.updatePasswordHash({
      vendorId,
      passwordHash: newPasswordHash
    });

  if (!updated) {
    throw new AppError(
      "Vendor password could not be updated",
      500,
      "PASSWORD_UPDATE_FAILED"
    );
  }

  if (logoutOtherSessions) {
    await logoutAllDevices({
      userType: "vendor",
      userId: vendorId
    });
  }

  return true;
};

module.exports = {
  login,
  refreshAccessToken,
  getCurrentVendor,
  logout,
  logoutAll,
  changePassword
};