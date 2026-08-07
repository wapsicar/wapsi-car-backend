const userAuthRepository = require(
  "../repositories/userAuth.repository"
);

const otpService = require("./otp.service");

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
| Sanitize User
|--------------------------------------------------------------------------
| Password hash aur internal sensitive fields response mein nahi jayenge.
*/

const sanitizeUser = (user) => {
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    full_name: user.full_name,
    mobile: user.mobile,
    email: user.email,
    profile_image_url: user.profile_image_url,
    mobile_verified_at: user.mobile_verified_at,
    mobile_verified: Boolean(
      user.mobile_verified_at
    ),
    status: user.status,
    last_login_at: user.last_login_at,
    created_at: user.created_at,
    addresses: Array.isArray(user.addresses)
      ? user.addresses
      : [],
    current_booking:
      user.current_booking || null
  };
};

/*
|--------------------------------------------------------------------------
| Validate User Status
|--------------------------------------------------------------------------
*/

const validateUserStatus = (
  user,
  {
    requireMobileVerification = true,
    useGenericCredentialsError = false
  } = {}
) => {
  if (!user) {
    throw new AppError(
      useGenericCredentialsError
        ? "Invalid email/mobile or password"
        : "User account not found",
      useGenericCredentialsError ? 401 : 404,
      useGenericCredentialsError
        ? "INVALID_CREDENTIALS"
        : "USER_NOT_FOUND"
    );
  }

  if (user.status === "blocked") {
    throw new AppError(
      "User account is blocked",
      403,
      "ACCOUNT_BLOCKED"
    );
  }

  if (user.status === "deleted") {
    throw new AppError(
      "User account is not available",
      403,
      "ACCOUNT_DELETED"
    );
  }

  if (user.status !== "active") {
    throw new AppError(
      "User account is not active",
      403,
      "ACCOUNT_NOT_ACTIVE"
    );
  }

  if (
    requireMobileVerification &&
    !user.mobile_verified_at
  ) {
    throw new AppError(
      "Mobile number verification is required",
      403,
      "MOBILE_NOT_VERIFIED"
    );
  }

  return true;
};

/*
|--------------------------------------------------------------------------
| Generate User Tokens
|--------------------------------------------------------------------------
*/

const generateUserTokens = async ({
  user,
  deviceName = null,
  ipAddress = null
}) => {
  const accessToken = generateAccessToken({
    id: user.id,
    userType: "user",
    role: "user",
    permissions: []
  });

  const refreshToken = await createRefreshToken({
    userType: "user",
    userId: user.id,
    deviceName,
    ipAddress
  });

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: "Bearer"
  };
};

/*
|--------------------------------------------------------------------------
| Register User
|--------------------------------------------------------------------------
| Registration ke baad OTP send hoga.
| Mobile verify hone se pehle login allowed nahi hoga.
*/

const register = async ({
  fullName,
  mobile,
  email = null,
  password
}) => {
  const mobileExists =
    await userAuthRepository.mobileExists(
      mobile
    );

  if (mobileExists) {
    throw new AppError(
      "This mobile number is already registered",
      409,
      "DUPLICATE_MOBILE"
    );
  }

  if (email) {
    const emailExists =
      await userAuthRepository.emailExists(
        email
      );

    if (emailExists) {
      throw new AppError(
        "This email address is already registered",
        409,
        "DUPLICATE_EMAIL"
      );
    }
  }

  validatePasswordStrength(password);

  const passwordHash =
    await hashPassword(password);

  const user =
    await userAuthRepository.create({
      fullName,
      mobile,
      email,
      passwordHash,
      mobileVerifiedAt: null,
      status: "active"
    });

  const otp = await otpService.sendOtp({
    mobile,
    purpose: "register"
  });

  return {
    user: sanitizeUser(user),
    verification_required: true,
    otp
  };
};

/*
|--------------------------------------------------------------------------
| User Login
|--------------------------------------------------------------------------
*/

const login = async ({
  identifier,
  password,
  deviceName = null,
  ipAddress = null
}) => {
  const user =
    await userAuthRepository.findByLoginIdentifier(
      identifier
    );

  if (!user) {
    throw new AppError(
      "Invalid email/mobile or password",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  validateUserStatus(user, {
    requireMobileVerification: false,
    useGenericCredentialsError: true
  });

  if (!user.password_hash) {
    throw new AppError(
      "Password login is not configured for this account",
      401,
      "PASSWORD_LOGIN_NOT_AVAILABLE"
    );
  }

  const passwordMatched =
    await comparePassword(
      password,
      user.password_hash
    );

  if (!passwordMatched) {
    throw new AppError(
      "Invalid email/mobile or password",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  if (!user.mobile_verified_at) {
    const otp = await otpService.sendOtp({
      mobile: user.mobile,
      purpose: "mobile_verification"
    });

    throw new AppError(
      "Mobile number verification is required",
      403,
      "MOBILE_NOT_VERIFIED",
      {
        mobile: user.mobile,
        verification_required: true,
        otp
      }
    );
  }

  if (needsRehash(user.password_hash)) {
    const updatedPasswordHash =
      await hashPassword(password);

    await userAuthRepository.updatePasswordHash({
      userId: user.id,
      passwordHash: updatedPasswordHash
    });
  }

  const tokens = await generateUserTokens({
    user,
    deviceName,
    ipAddress
  });

  await userAuthRepository.updateLastLogin(
    user.id
  );

  const profile =
    await userAuthRepository.getCompleteProfile(
      user.id
    );

  return {
    user: sanitizeUser({
      ...profile,
      last_login_at: new Date()
    }),
    tokens
  };
};

/*
|--------------------------------------------------------------------------
| Send OTP
|--------------------------------------------------------------------------
*/

const sendOtp = async ({
  mobile,
  purpose
}) => {
  if (
    purpose === "forgot_password" ||
    purpose === "login" ||
    purpose === "mobile_verification"
  ) {
    const user =
      await userAuthRepository.findByMobile(
        mobile
      );

    if (!user) {
      throw new AppError(
        "User account not found for this mobile number",
        404,
        "USER_NOT_FOUND"
      );
    }

    validateUserStatus(user, {
      requireMobileVerification: false
    });
  }

  if (purpose === "register") {
    const existingUser =
      await userAuthRepository.findByMobile(
        mobile
      );

    if (
      existingUser &&
      existingUser.mobile_verified_at
    ) {
      throw new AppError(
        "This mobile number is already registered and verified",
        409,
        "DUPLICATE_MOBILE"
      );
    }
  }

  return otpService.sendOtp({
    mobile,
    purpose
  });
};

/*
|--------------------------------------------------------------------------
| Verify Registration or Mobile OTP
|--------------------------------------------------------------------------
*/

const verifyOtp = async ({
  mobile,
  purpose,
  code,
  deviceName = null,
  ipAddress = null
}) => {
  const verificationResult =
    await otpService.verifyOtp({
      mobile,
      purpose,
      code
    });

  const user =
    await userAuthRepository.findByMobile(
      mobile
    );

  if (!user) {
    throw new AppError(
      "User account not found",
      404,
      "USER_NOT_FOUND"
    );
  }

  validateUserStatus(user, {
    requireMobileVerification: false
  });

  if (
    purpose === "register" ||
    purpose === "mobile_verification"
  ) {
    await userAuthRepository.markMobileVerified(
      user.id
    );
  }

  const updatedUser =
    await userAuthRepository.getCompleteProfile(
      user.id
    );

  let tokens = null;

  if (
    purpose === "register" ||
    purpose === "login" ||
    purpose === "mobile_verification"
  ) {
    tokens = await generateUserTokens({
      user: updatedUser,
      deviceName,
      ipAddress
    });

    await userAuthRepository.updateLastLogin(
      user.id
    );
  }

  return {
    verification: verificationResult,
    user: sanitizeUser({
      ...updatedUser,
      mobile_verified_at:
        updatedUser.mobile_verified_at ||
        new Date(),
      last_login_at: tokens
        ? new Date()
        : updatedUser.last_login_at
    }),
    tokens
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

  if (decoded.type !== "user") {
    throw new AppError(
      "Refresh token does not belong to a user account",
      401,
      "INVALID_REFRESH_TOKEN_TYPE"
    );
  }

  const user =
    await userAuthRepository.findActiveById(
      decoded.sub
    );

  validateUserStatus(user);

  const tokens =
    await generateUserTokens({
      user,
      deviceName:
        deviceName ||
        decoded.device_name ||
        null,
      ipAddress
    });

  /*
  |--------------------------------------------------------------------------
  | Refresh Token Rotation
  |--------------------------------------------------------------------------
  */

  await logoutCurrentDevice(refreshToken);

  return {
    user: sanitizeUser(user),
    tokens
  };
};

/*
|--------------------------------------------------------------------------
| Get Current User
|--------------------------------------------------------------------------
*/

const getCurrentUser = async (userId) => {

  const user =
    await userAuthRepository.getCompleteProfile(
      userId
    );

  validateUserStatus(user);

  return sanitizeUser(user);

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

  await logoutCurrentDevice(
    refreshToken
  );

  return true;

};

/*
|--------------------------------------------------------------------------
| Logout All Devices
|--------------------------------------------------------------------------
*/

const logoutAll = async (userId) => {

  await logoutAllDevices({

    userType: "user",

    userId

  });

  return true;

};

/*
|--------------------------------------------------------------------------
| Change Password
|--------------------------------------------------------------------------
*/

const changePassword = async ({
  userId,
  currentPassword,
  newPassword,
  logoutOtherSessions = true
}) => {

  const user =
    await userAuthRepository.findById(
      userId
    );

  validateUserStatus(user);

  if (!user.password_hash) {
    throw new AppError(
      "Password login is not configured for this account",
      400,
      "PASSWORD_LOGIN_NOT_AVAILABLE"
    );
  }

  const matched =
    await comparePassword(
      currentPassword,
      user.password_hash
    );

  if (!matched) {
    throw new AppError(
      "Current password is incorrect",
      401,
      "INVALID_CURRENT_PASSWORD"
    );
  }

  const samePassword =
    await comparePassword(
      newPassword,
      user.password_hash
    );

  if (samePassword) {
    throw new AppError(
      "New password must be different from current password",
      422,
      "PASSWORD_NOT_CHANGED"
    );
  }

  validatePasswordStrength(
    newPassword
  );

  const passwordHash =
    await hashPassword(
      newPassword
    );

  await userAuthRepository.updatePasswordHash({

    userId,

    passwordHash

  });

  if (logoutOtherSessions) {

    await logoutAllDevices({

      userType: "user",

      userId

    });

  }

  return true;

};

/*
|--------------------------------------------------------------------------
| Reset Password
|--------------------------------------------------------------------------
*/

const resetPassword = async ({
  mobile,
  otp,
  newPassword
}) => {

  await otpService.verifyOtp({

    mobile,

    purpose: "forgot_password",

    code: otp

  });

  const user =
    await userAuthRepository.findByMobile(
      mobile
    );

  if (!user) {
    throw new AppError(
      "User account not found",
      404,
      "USER_NOT_FOUND"
    );
  }

  validatePasswordStrength(
    newPassword
  );

  const passwordHash =
    await hashPassword(
      newPassword
    );

  await userAuthRepository.updatePasswordHash({

    userId: user.id,

    passwordHash

  });

  await logoutAllDevices({

    userType: "user",

    userId: user.id

  });

  return true;

};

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

  refreshAccessToken,

  getCurrentUser,

  logout,

  logoutAll,

  changePassword,

  resetPassword

};