const database = require(
  "../../../config/database"
);

/*
|--------------------------------------------------------------------------
| Database Executor
|--------------------------------------------------------------------------
*/

const getExecutor = (
  connection = null
) => {
  return (
    connection ||
    database.getPool()
  );
};

/*
|--------------------------------------------------------------------------
| Create Ride Start OTP
|--------------------------------------------------------------------------
*/

const create = async (
  {
    mobile,
    bookingId,
    codeHash,
    expiresAt
  },
  connection = null
) => {
  const executor =
    getExecutor(
      connection
    );

  const [
    result
  ] =
    await executor.execute(
      `
        INSERT INTO otp_codes (
          mobile,
          purpose,
          reference_type,
          reference_id,
          code_hash,
          expires_at,
          verified_at,
          attempts,
          created_at
        )
        VALUES (
          ?,
          'ride_start',
          'booking',
          ?,
          ?,
          ?,
          NULL,
          0,
          NOW()
        )
      `,
      [
        mobile,
        bookingId,
        codeHash,
        expiresAt
      ]
    );

  return findById(
    result.insertId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Find OTP by ID
|--------------------------------------------------------------------------
*/

const findById = async (
  otpId,
  connection = null
) => {
  const executor =
    getExecutor(
      connection
    );

  const [
    rows
  ] =
    await executor.execute(
      `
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
        WHERE id = ?
          AND purpose = 'ride_start'
          AND reference_type = 'booking'
        LIMIT 1
      `,
      [
        otpId
      ]
    );

  return (
    rows[0] ||
    null
  );
};

/*
|--------------------------------------------------------------------------
| Find Active OTP by Booking ID
|--------------------------------------------------------------------------
*/

const findActiveByBookingId = async (
  bookingId,
  connection = null
) => {
  const executor =
    getExecutor(
      connection
    );

  const [
    rows
  ] =
    await executor.execute(
      `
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
        WHERE purpose = 'ride_start'
          AND reference_type = 'booking'
          AND reference_id = ?
          AND verified_at IS NULL
          AND expires_at > NOW()
        ORDER BY
          id DESC
        LIMIT 1
      `,
      [
        bookingId
      ]
    );

  return (
    rows[0] ||
    null
  );
};

/*
|--------------------------------------------------------------------------
| Find Active OTP by Booking ID for Update
|--------------------------------------------------------------------------
*/

const findActiveByBookingIdForUpdate =
  async (
    bookingId,
    connection
  ) => {
    if (!connection) {
      throw new Error(
        "Database transaction connection is required"
      );
    }

    const [
      rows
    ] =
      await connection.execute(
        `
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
          WHERE purpose = 'ride_start'
            AND reference_type = 'booking'
            AND reference_id = ?
            AND verified_at IS NULL
            AND expires_at > NOW()
          ORDER BY
            id DESC
          LIMIT 1
          FOR UPDATE
        `,
        [
          bookingId
        ]
      );

    return (
      rows[0] ||
      null
    );
  };

/*
|--------------------------------------------------------------------------
| Expire Previous OTPs
|--------------------------------------------------------------------------
*/

const expireActiveByBookingId = async (
  bookingId,
  connection = null
) => {
  const executor =
    getExecutor(
      connection
    );

  const [
    result
  ] =
    await executor.execute(
      `
        UPDATE otp_codes
        SET
          expires_at = NOW()
        WHERE purpose = 'ride_start'
          AND reference_type = 'booking'
          AND reference_id = ?
          AND verified_at IS NULL
          AND expires_at > NOW()
      `,
      [
        bookingId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Increment Failed Attempt
|--------------------------------------------------------------------------
*/

const incrementAttempts = async (
  otpId,
  connection = null
) => {
  const executor =
    getExecutor(
      connection
    );

  const [
    result
  ] =
    await executor.execute(
      `
        UPDATE otp_codes
        SET
          attempts =
            attempts + 1
        WHERE id = ?
          AND purpose = 'ride_start'
          AND verified_at IS NULL
      `,
      [
        otpId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Mark OTP Verified
|--------------------------------------------------------------------------
*/

const markVerified = async (
  otpId,
  connection = null
) => {
  const executor =
    getExecutor(
      connection
    );

  const [
    result
  ] =
    await executor.execute(
      `
        UPDATE otp_codes
        SET
          verified_at = NOW()
        WHERE id = ?
          AND purpose = 'ride_start'
          AND verified_at IS NULL
          AND expires_at > NOW()
      `,
      [
        otpId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Delete Expired Ride OTPs
|--------------------------------------------------------------------------
*/

const deleteExpired = async (
  connection = null
) => {
  const executor =
    getExecutor(
      connection
    );

  const [
    result
  ] =
    await executor.execute(
      `
        DELETE FROM otp_codes
        WHERE purpose = 'ride_start'
          AND (
            expires_at <= NOW()
            OR verified_at IS NOT NULL
          )
          AND created_at <
            DATE_SUB(
              NOW(),
              INTERVAL 7 DAY
            )
      `
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  create,
  findById,
  findActiveByBookingId,
  findActiveByBookingIdForUpdate,
  expireActiveByBookingId,
  incrementAttempts,
  markVerified,
  deleteExpired
};