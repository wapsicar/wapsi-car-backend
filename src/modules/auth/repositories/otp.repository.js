"use strict";

const database = require(
  "../../../config/database"
);

/*
|--------------------------------------------------------------------------
| Normalize Optional Reference
|--------------------------------------------------------------------------
|
| Normal OTPs:
| referenceType = null
| referenceId   = null
|
| Ride-start OTP:
| referenceType = "booking"
| referenceId   = booking ID
|
*/

const normalizeReference = ({
  referenceType = null,
  referenceId = null
} = {}) => {
  const normalizedReferenceType =
    referenceType === undefined ||
    referenceType === null ||
    referenceType === ""
      ? null
      : String(referenceType).trim();

  const normalizedReferenceId =
    referenceId === undefined ||
    referenceId === null ||
    referenceId === ""
      ? null
      : Number(referenceId);

  return {
    referenceType:
      normalizedReferenceType,

    referenceId:
      Number.isInteger(
        normalizedReferenceId
      ) &&
      normalizedReferenceId > 0
        ? normalizedReferenceId
        : null
  };
};

/*
|--------------------------------------------------------------------------
| Create OTP Record
|--------------------------------------------------------------------------
*/

const create = async ({
  mobile,
  purpose,
  codeHash,
  expiresAt,
  referenceType = null,
  referenceId = null
}) => {
  const reference =
    normalizeReference({
      referenceType,
      referenceId
    });

  const sql = `
    INSERT INTO otp_codes (
      mobile,
      purpose,
      reference_type,
      reference_id,
      code_hash,
      expires_at,
      attempts,
      created_at
    )
    VALUES (
      :mobile,
      :purpose,
      :referenceType,
      :referenceId,
      :codeHash,
      :expiresAt,
      0,
      NOW()
    )
  `;

  const result =
    await database.query(
      sql,
      {
        mobile,
        purpose,

        referenceType:
          reference.referenceType,

        referenceId:
          reference.referenceId,

        codeHash,
        expiresAt
      }
    );

  return {
    id: result.insertId,
    mobile,
    purpose,

    reference_type:
      reference.referenceType,

    reference_id:
      reference.referenceId,

    expires_at: expiresAt
  };
};

/*
|--------------------------------------------------------------------------
| Find Latest Active OTP
|--------------------------------------------------------------------------
|
| Important:
|
| Normal OTPs:
| referenceType = null
| referenceId   = null
|
| Ride-start OTP:
| referenceType = "booking"
| referenceId   = booking ID
|
| Null-safe comparison ke liye MySQL ka <=> operator use kiya gaya hai.
|
*/

const findLatestActive = async ({
  mobile,
  purpose,
  referenceType = null,
  referenceId = null
}) => {
  const reference =
    normalizeReference({
      referenceType,
      referenceId
    });

  const sql = `
    SELECT
      id,
      mobile,
      purpose,
      reference_type,
      reference_id,
      code_hash,
      expires_at,
      verified_at,
      attempts,
      created_at
    FROM otp_codes
    WHERE mobile = :mobile
      AND purpose = :purpose
      AND reference_type
        <=> :referenceType
      AND reference_id
        <=> :referenceId
      AND verified_at IS NULL
      AND expires_at > NOW()
    ORDER BY created_at DESC
    LIMIT 1
  `;

  const rows =
    await database.query(
      sql,
      {
        mobile,
        purpose,

        referenceType:
          reference.referenceType,

        referenceId:
          reference.referenceId
      }
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find by ID
|--------------------------------------------------------------------------
*/

const findById = async (
  otpId
) => {
  const sql = `
    SELECT
      id,
      mobile,
      purpose,
      reference_type,
      reference_id,
      code_hash,
      expires_at,
      verified_at,
      attempts,
      created_at
    FROM otp_codes
    WHERE id = :otpId
    LIMIT 1
  `;

  const rows =
    await database.query(
      sql,
      {
        otpId
      }
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Increment Attempts
|--------------------------------------------------------------------------
*/

const incrementAttempts =
  async (
    otpId
  ) => {
    const sql = `
      UPDATE otp_codes
      SET attempts =
        attempts + 1
      WHERE id = :otpId
        AND verified_at IS NULL
    `;

    const result =
      await database.query(
        sql,
        {
          otpId
        }
      );

    return (
      result.affectedRows > 0
    );
  };

/*
|--------------------------------------------------------------------------
| Mark Verified
|--------------------------------------------------------------------------
*/

const markVerified =
  async (
    otpId
  ) => {
    const sql = `
      UPDATE otp_codes
      SET verified_at = NOW()
      WHERE id = :otpId
        AND verified_at IS NULL
        AND expires_at > NOW()
    `;

    const result =
      await database.query(
        sql,
        {
          otpId
        }
      );

    return (
      result.affectedRows > 0
    );
  };

/*
|--------------------------------------------------------------------------
| Invalidate Previous OTPs
|--------------------------------------------------------------------------
|
| Sirf same:
|
| mobile
| purpose
| reference_type
| reference_id
|
| wale active OTP records invalidate honge.
|
| Is se ek booking ka naya OTP doosri booking ka OTP invalidate nahi karega.
|
*/

const invalidateActiveByMobileAndPurpose =
  async ({
    mobile,
    purpose,
    referenceType = null,
    referenceId = null
  }) => {
    const reference =
      normalizeReference({
        referenceType,
        referenceId
      });

    const sql = `
      UPDATE otp_codes
      SET expires_at = NOW()
      WHERE mobile = :mobile
        AND purpose = :purpose
        AND reference_type
          <=> :referenceType
        AND reference_id
          <=> :referenceId
        AND verified_at IS NULL
        AND expires_at > NOW()
    `;

    const result =
      await database.query(
        sql,
        {
          mobile,
          purpose,

          referenceType:
            reference.referenceType,

          referenceId:
            reference.referenceId
        }
      );

    return result.affectedRows;
  };

/*
|--------------------------------------------------------------------------
| Delete Expired OTP Records
|--------------------------------------------------------------------------
*/

const deleteExpired = async ({
  retentionDays = 30
} = {}) => {
  const sql = `
    DELETE FROM otp_codes
    WHERE expires_at < DATE_SUB(
      NOW(),
      INTERVAL :retentionDays DAY
    )
  `;

  const result =
    await database.query(
      sql,
      {
        retentionDays
      }
    );

  return result.affectedRows;
};

/*
|--------------------------------------------------------------------------
| Count Recent OTP Requests
|--------------------------------------------------------------------------
|
| Rate limit same OTP context par apply hoga.
|
| Normal authentication OTP:
| mobile + purpose + null reference
|
| Ride-start OTP:
| mobile + purpose + booking reference
|
*/

const countRecentRequests =
  async ({
    mobile,
    purpose,
    referenceType = null,
    referenceId = null,
    minutes = 15
  }) => {
    const reference =
      normalizeReference({
        referenceType,
        referenceId
      });

    const sql = `
      SELECT
        COUNT(*) AS total
      FROM otp_codes
      WHERE mobile = :mobile
        AND purpose = :purpose
        AND reference_type
          <=> :referenceType
        AND reference_id
          <=> :referenceId
        AND created_at >= DATE_SUB(
          NOW(),
          INTERVAL :minutes MINUTE
        )
    `;

    const rows =
      await database.query(
        sql,
        {
          mobile,
          purpose,

          referenceType:
            reference.referenceType,

          referenceId:
            reference.referenceId,

          minutes
        }
      );

    return Number(
      rows[0]?.total || 0
    );
  };

module.exports = {
  create,
  findLatestActive,
  findById,
  incrementAttempts,
  markVerified,
  invalidateActiveByMobileAndPurpose,
  deleteExpired,
  countRecentRequests
};