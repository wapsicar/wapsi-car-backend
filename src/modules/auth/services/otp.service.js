"use strict";

const crypto = require(
  "crypto"
);

const otpRepository = require(
  "../repositories/otp.repository"
);

const AppError = require(
  "../../../utils/AppError"
);
const { sendSms } = require("../../../services/sms.service");

/*
|--------------------------------------------------------------------------
| OTP Configuration
|--------------------------------------------------------------------------
*/

const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = 5;
const MAX_VERIFY_ATTEMPTS = 5;
const MAX_REQUESTS_PER_WINDOW = 5;
const REQUEST_WINDOW_MINUTES = 15;

/*
|--------------------------------------------------------------------------
| Supported OTP Purposes
|--------------------------------------------------------------------------
*/

const SUPPORTED_PURPOSES = Object.freeze([
  "register",
  "login",
  "forgot_password",
  "mobile_verification",
  "ride_start"
]);

/*
|--------------------------------------------------------------------------
| Supported OTP Reference Types
|--------------------------------------------------------------------------
|
| Normal authentication OTPs:
| referenceType = null
| referenceId   = null
|
| Ride-start OTP:
| referenceType = "booking"
| referenceId   = booking ID
|
*/

const SUPPORTED_REFERENCE_TYPES =
  Object.freeze([
    "booking"
  ]);

/*
|--------------------------------------------------------------------------
| Validate Purpose
|--------------------------------------------------------------------------
*/

const validatePurpose = (
  purpose
) => {
  if (
    !SUPPORTED_PURPOSES.includes(
      purpose
    )
  ) {
    throw new AppError(
      "Invalid OTP purpose",
      422,
      "INVALID_OTP_PURPOSE"
    );
  }
};

/*
|--------------------------------------------------------------------------
| Normalize Mobile
|--------------------------------------------------------------------------
*/

const normalizeMobile = (
  mobile
) => {
  if (
    typeof mobile !== "string" ||
    !mobile.trim()
  ) {
    throw new AppError(
      "Mobile number is required",
      422,
      "MOBILE_REQUIRED"
    );
  }

  return mobile
    .replace(
      /[\s()-]/g,
      ""
    )
    .trim();
};

/*
|--------------------------------------------------------------------------
| Normalize Reference Type
|--------------------------------------------------------------------------
*/

const normalizeReferenceType = (
  referenceType
) => {
  if (
    referenceType === undefined ||
    referenceType === null ||
    referenceType === ""
  ) {
    return null;
  }

  if (
    typeof referenceType !==
    "string"
  ) {
    throw new AppError(
      "OTP reference type must be a string",
      422,
      "INVALID_OTP_REFERENCE_TYPE"
    );
  }

  const normalizedReferenceType =
    referenceType.trim();

  if (
    !SUPPORTED_REFERENCE_TYPES.includes(
      normalizedReferenceType
    )
  ) {
    throw new AppError(
      "Invalid OTP reference type",
      422,
      "INVALID_OTP_REFERENCE_TYPE"
    );
  }

  return normalizedReferenceType;
};

/*
|--------------------------------------------------------------------------
| Normalize Reference ID
|--------------------------------------------------------------------------
*/

const normalizeReferenceId = (
  referenceId
) => {
  if (
    referenceId === undefined ||
    referenceId === null ||
    referenceId === ""
  ) {
    return null;
  }

  const normalizedReferenceId =
    Number(referenceId);

  if (
    !Number.isSafeInteger(
      normalizedReferenceId
    ) ||
    normalizedReferenceId <= 0
  ) {
    throw new AppError(
      "OTP reference ID must be a valid positive integer",
      422,
      "INVALID_OTP_REFERENCE_ID"
    );
  }

  return normalizedReferenceId;
};

/*
|--------------------------------------------------------------------------
| Normalize OTP Reference
|--------------------------------------------------------------------------
|
| referenceType aur referenceId dono:
|
| - Dono null hone chahiye
| - Ya dono valid values honi chahiye
|
*/

const normalizeReference = ({
  referenceType = null,
  referenceId = null
} = {}) => {
  const normalizedReferenceType =
    normalizeReferenceType(
      referenceType
    );

  const normalizedReferenceId =
    normalizeReferenceId(
      referenceId
    );

  const hasReferenceType =
    normalizedReferenceType !== null;

  const hasReferenceId =
    normalizedReferenceId !== null;

  if (
    hasReferenceType !==
    hasReferenceId
  ) {
    throw new AppError(
      "OTP reference type and reference ID must be provided together",
      422,
      "INCOMPLETE_OTP_REFERENCE"
    );
  }

  return {
    referenceType:
      normalizedReferenceType,

    referenceId:
      normalizedReferenceId
  };
};

/*
|--------------------------------------------------------------------------
| Validate Purpose Reference Combination
|--------------------------------------------------------------------------
|
| ride_start OTP ko booking reference ke baghair create ya verify nahi
| karna chahiye.
|
| Normal authentication OTP purposes ke saath reference allowed nahi hai.
|
*/

const validatePurposeReference = ({
  purpose,
  referenceType,
  referenceId
}) => {
  if (
    purpose === "ride_start"
  ) {
    if (
      referenceType !==
        "booking" ||
      referenceId === null
    ) {
      throw new AppError(
        "Ride-start OTP requires a valid booking reference",
        422,
        "RIDE_START_BOOKING_REFERENCE_REQUIRED"
      );
    }

    return;
  }

  if (
    referenceType !== null ||
    referenceId !== null
  ) {
    throw new AppError(
      "OTP reference is not allowed for this purpose",
      422,
      "OTP_REFERENCE_NOT_ALLOWED"
    );
  }
};

/*
|--------------------------------------------------------------------------
| Generate OTP Code
|--------------------------------------------------------------------------
*/

const generateOtpCode = () => {
  const minimum =
    10 ** (
      OTP_LENGTH - 1
    );

  const maximum =
    10 ** OTP_LENGTH;

  return String(
    crypto.randomInt(
      minimum,
      maximum
    )
  );
};

/*
|--------------------------------------------------------------------------
| Hash OTP Code
|--------------------------------------------------------------------------
*/

const hashOtpCode = (
  code
) => {
  if (
    typeof code !== "string" ||
    !code.trim()
  ) {
    throw new AppError(
      "OTP code is required",
      422,
      "OTP_REQUIRED"
    );
  }

  return crypto
    .createHash(
      "sha256"
    )
    .update(
      code.trim()
    )
    .digest(
      "hex"
    );
};

/*
|--------------------------------------------------------------------------
| Validate OTP Code Format
|--------------------------------------------------------------------------
*/

const validateOtpCode = (
  code
) => {
  if (
    typeof code !== "string" ||
    !/^\d{6}$/.test(
      code.trim()
    )
  ) {
    throw new AppError(
      "OTP must be a valid 6-digit code",
      422,
      "INVALID_OTP_FORMAT"
    );
  }

  return code.trim();
};

/*
|--------------------------------------------------------------------------
| Get OTP Expiry Date
|--------------------------------------------------------------------------
*/

const getExpiryDate = () => {
  return new Date(
    Date.now() +
      OTP_EXPIRY_MINUTES *
        60 *
        1000
  );
};

/*
|--------------------------------------------------------------------------
| Send OTP
|--------------------------------------------------------------------------
|
| Development mode:
| OTP response mein return hoga.
|
| Production:
| OTP SMS provider ke through send hoga aur response mein raw OTP return
| nahi hoga.
|
*/

const sendOtp = async ({
  mobile,
  purpose,
  referenceType = null,
  referenceId = null
}) => {
  const normalizedMobile =
    normalizeMobile(
      mobile
    );

  validatePurpose(
    purpose
  );

  const reference =
    normalizeReference({
      referenceType,
      referenceId
    });

  validatePurposeReference({
    purpose,

    referenceType:
      reference.referenceType,

    referenceId:
      reference.referenceId
  });

  const recentRequestCount =
    await otpRepository
      .countRecentRequests({
        mobile:
          normalizedMobile,

        purpose,

        referenceType:
          reference.referenceType,

        referenceId:
          reference.referenceId,

        minutes:
          REQUEST_WINDOW_MINUTES
      });

  if (
    recentRequestCount >=
    MAX_REQUESTS_PER_WINDOW
  ) {
    throw new AppError(
      "Too many OTP requests. Please try again later",
      429,
      "OTP_REQUEST_LIMIT_EXCEEDED"
    );
  }

  await otpRepository
    .invalidateActiveByMobileAndPurpose({
      mobile:
        normalizedMobile,

      purpose,

      referenceType:
        reference.referenceType,

      referenceId:
        reference.referenceId
    });

  const code =
    generateOtpCode();

  const codeHash =
    hashOtpCode(
      code
    );

  const expiresAt =
    getExpiryDate();

  const otpRecord =
    await otpRepository.create({
      mobile:
        normalizedMobile,

      purpose,

      referenceType:
        reference.referenceType,

      referenceId:
        reference.referenceId,

      codeHash,
      expiresAt
    });

  if (process.env.NODE_ENV === "production") {
    try {
      await sendSms({
        to: normalizedMobile,
        message: `${code} is your Wapsi Car verification code. It expires in ${OTP_EXPIRY_MINUTES} minutes. Do not share this code.`
      });
    } catch (error) {
      await otpRepository.invalidateActiveByMobileAndPurpose({
        mobile: normalizedMobile,
        purpose,
        referenceType: reference.referenceType,
        referenceId: reference.referenceId
      });
      throw error;
    }
  }

  return {
    otp_id:
      otpRecord.id,

    mobile:
      normalizedMobile,

    purpose,

    reference_type:
      reference.referenceType,

    reference_id:
      reference.referenceId,

    expires_at:
      expiresAt,

    expires_in_seconds:
      OTP_EXPIRY_MINUTES *
      60,

    /*
    |--------------------------------------------------------------------------
    | Development OTP
    |--------------------------------------------------------------------------
    |
    | Production environment mein raw OTP response mein return nahi hoga.
    |
    */

    development_otp:
      process.env.NODE_ENV ===
      "production"
        ? undefined
        : code
  };
};

/*
|--------------------------------------------------------------------------
| Verify OTP
|--------------------------------------------------------------------------
*/

const verifyOtp = async ({
  mobile,
  purpose,
  code,
  referenceType = null,
  referenceId = null
}) => {
  const normalizedMobile =
    normalizeMobile(
      mobile
    );

  validatePurpose(
    purpose
  );

  const reference =
    normalizeReference({
      referenceType,
      referenceId
    });

  validatePurposeReference({
    purpose,

    referenceType:
      reference.referenceType,

    referenceId:
      reference.referenceId
  });

  const normalizedCode =
    validateOtpCode(
      code
    );

  const otp =
    await otpRepository
      .findLatestActive({
        mobile:
          normalizedMobile,

        purpose,

        referenceType:
          reference.referenceType,

        referenceId:
          reference.referenceId
      });

  if (!otp) {
    throw new AppError(
      "OTP is invalid or expired",
      400,
      "OTP_INVALID_OR_EXPIRED"
    );
  }

  if (
    Number(
      otp.attempts
    ) >=
    MAX_VERIFY_ATTEMPTS
  ) {
    throw new AppError(
      "Maximum OTP verification attempts exceeded",
      429,
      "OTP_ATTEMPTS_EXCEEDED"
    );
  }

  const providedHash =
    hashOtpCode(
      normalizedCode
    );

  const storedHashBuffer =
    Buffer.from(
      String(
        otp.code_hash
      ),
      "hex"
    );

  const providedHashBuffer =
    Buffer.from(
      providedHash,
      "hex"
    );

  const hashesHaveSameLength =
    storedHashBuffer.length ===
    providedHashBuffer.length;

  const isOtpValid =
    hashesHaveSameLength &&
    crypto.timingSafeEqual(
      storedHashBuffer,
      providedHashBuffer
    );

  if (!isOtpValid) {
    await otpRepository
      .incrementAttempts(
        otp.id
      );

    throw new AppError(
      "OTP code is incorrect",
      400,
      "INVALID_OTP"
    );
  }

  const verified =
    await otpRepository
      .markVerified(
        otp.id
      );

  if (!verified) {
    throw new AppError(
      "OTP could not be verified",
      400,
      "OTP_VERIFICATION_FAILED"
    );
  }

  return {
    otp_id:
      otp.id,

    mobile:
      normalizedMobile,

    purpose,

    reference_type:
      reference.referenceType,

    reference_id:
      reference.referenceId,

    verified: true,

    verified_at:
      new Date()
  };
};

/*
|--------------------------------------------------------------------------
| Resend OTP
|--------------------------------------------------------------------------
*/

const resendOtp = async ({
  mobile,
  purpose,
  referenceType = null,
  referenceId = null
}) => {
  return sendOtp({
    mobile,
    purpose,
    referenceType,
    referenceId
  });
};

/*
|--------------------------------------------------------------------------
| Cleanup Expired OTP Records
|--------------------------------------------------------------------------
*/

const cleanupExpiredOtps =
  async ({
    retentionDays = 30
  } = {}) => {
    const normalizedRetentionDays =
      Number(
        retentionDays
      );

    if (
      !Number.isSafeInteger(
        normalizedRetentionDays
      ) ||
      normalizedRetentionDays <
        1
    ) {
      throw new AppError(
        "Retention days must be a valid positive integer",
        422,
        "INVALID_OTP_RETENTION_DAYS"
      );
    }

    return otpRepository
      .deleteExpired({
        retentionDays:
          normalizedRetentionDays
      });
  };

module.exports = {
  OTP_LENGTH,
  OTP_EXPIRY_MINUTES,
  MAX_VERIFY_ATTEMPTS,
  MAX_REQUESTS_PER_WINDOW,
  REQUEST_WINDOW_MINUTES,
  SUPPORTED_PURPOSES,
  SUPPORTED_REFERENCE_TYPES,
  sendOtp,
  verifyOtp,
  resendOtp,
  cleanupExpiredOtps
};
