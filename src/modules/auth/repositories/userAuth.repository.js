const database = require("../../../config/database");

/*
|--------------------------------------------------------------------------
| Common User Authentication Select
|--------------------------------------------------------------------------
*/

const userAuthSelect = `
  SELECT
    u.id,
    u.full_name,
    u.mobile,
    u.email,
    u.password_hash,
    u.profile_image_url,
    u.mobile_verified_at,
    u.status,
    u.last_login_at,
    u.created_at,
    u.updated_at
  FROM users AS u
`;

/*
|--------------------------------------------------------------------------
| Find User by Mobile
|--------------------------------------------------------------------------
*/

const findByMobile = async (mobile) => {
  const sql = `
    ${userAuthSelect}
    WHERE u.mobile = :mobile
      AND u.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    mobile
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find User by Email
|--------------------------------------------------------------------------
*/

const findByEmail = async (email) => {
  const sql = `
    ${userAuthSelect}
    WHERE LOWER(u.email) = LOWER(:email)
      AND u.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    email
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find User by Email or Mobile
|--------------------------------------------------------------------------
*/

const findByLoginIdentifier = async (identifier) => {
  const sql = `
    ${userAuthSelect}
    WHERE (
      u.mobile = :identifier
      OR LOWER(u.email) = LOWER(:identifier)
    )
      AND u.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    identifier
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find User by ID
|--------------------------------------------------------------------------
*/

const findById = async (userId) => {
  const sql = `
    ${userAuthSelect}
    WHERE u.id = :userId
      AND u.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    userId
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Active User by ID
|--------------------------------------------------------------------------
| Refresh token aur protected user session ke liye.
*/

const findActiveById = async (userId) => {
  const sql = `
    ${userAuthSelect}
    WHERE u.id = :userId
      AND u.status = 'active'
      AND u.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    userId
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Create User
|--------------------------------------------------------------------------
*/

const create = async ({
  fullName,
  mobile,
  email = null,
  passwordHash = null,
  profileImageUrl = null,
  mobileVerifiedAt = null,
  status = "active"
}) => {
  const sql = `
    INSERT INTO users (
      full_name,
      mobile,
      email,
      password_hash,
      profile_image_url,
      mobile_verified_at,
      status,
      created_at,
      updated_at
    )
    VALUES (
      :fullName,
      :mobile,
      :email,
      :passwordHash,
      :profileImageUrl,
      :mobileVerifiedAt,
      :status,
      NOW(),
      NOW()
    )
  `;

  const result = await database.query(sql, {
    fullName,
    mobile,
    email,
    passwordHash,
    profileImageUrl,
    mobileVerifiedAt,
    status
  });

  return findById(result.insertId);
};

/*
|--------------------------------------------------------------------------
| Update Last Login
|--------------------------------------------------------------------------
*/

const updateLastLogin = async (userId) => {
  const sql = `
    UPDATE users
    SET
      last_login_at = NOW(),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = :userId
      AND deleted_at IS NULL
  `;

  const result = await database.query(sql, {
    userId
  });

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| Update Password Hash
|--------------------------------------------------------------------------
*/

const updatePasswordHash = async ({
  userId,
  passwordHash
}) => {
  const sql = `
    UPDATE users
    SET
      password_hash = :passwordHash,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = :userId
      AND deleted_at IS NULL
  `;

  const result = await database.query(sql, {
    userId,
    passwordHash
  });

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| Mark Mobile Verified
|--------------------------------------------------------------------------
*/

const markMobileVerified = async (userId) => {
  const sql = `
    UPDATE users
    SET
      mobile_verified_at = COALESCE(
        mobile_verified_at,
        NOW()
      ),
      status = 'active',
      updated_at = CURRENT_TIMESTAMP
    WHERE id = :userId
      AND deleted_at IS NULL
  `;

  const result = await database.query(sql, {
    userId
  });

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| Update User Status
|--------------------------------------------------------------------------
*/

const updateStatus = async ({
  userId,
  status
}) => {
  const sql = `
    UPDATE users
    SET
      status = :status,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = :userId
      AND deleted_at IS NULL
  `;

  const result = await database.query(sql, {
    userId,
    status
  });

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| Check Mobile Exists
|--------------------------------------------------------------------------
*/

const mobileExists = async (
  mobile,
  excludeUserId = null
) => {
  const sql = `
    SELECT id
    FROM users
    WHERE mobile = :mobile
      AND deleted_at IS NULL
      AND (
        :excludeUserId IS NULL
        OR id <> :excludeUserId
      )
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    mobile,
    excludeUserId
  });

  return Boolean(rows[0]);
};

/*
|--------------------------------------------------------------------------
| Check Email Exists
|--------------------------------------------------------------------------
*/

const emailExists = async (
  email,
  excludeUserId = null
) => {
  if (!email) {
    return false;
  }

  const sql = `
    SELECT id
    FROM users
    WHERE LOWER(email) = LOWER(:email)
      AND deleted_at IS NULL
      AND (
        :excludeUserId IS NULL
        OR id <> :excludeUserId
      )
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    email,
    excludeUserId
  });

  return Boolean(rows[0]);
};

/*
|--------------------------------------------------------------------------
| Get User Addresses
|--------------------------------------------------------------------------
*/

const getAddresses = async (userId) => {
  const sql = `
    SELECT
      ua.id,
      ua.user_id,
      ua.address_label,
      ua.address,
      ua.city_id,
      ua.latitude,
      ua.longitude,
      ua.is_default,
      ua.created_at,
      ua.updated_at,
      c.city_name,
      c.province_name
    FROM user_addresses AS ua
    LEFT JOIN cities AS c
      ON c.id = ua.city_id
    WHERE ua.user_id = :userId
    ORDER BY
      ua.is_default DESC,
      ua.created_at DESC
  `;

  return database.query(sql, {
    userId
  });
};

/*
|--------------------------------------------------------------------------
| Get Current Booking
|--------------------------------------------------------------------------
*/

const getCurrentBooking = async (userId) => {
  const sql = `
    SELECT
      b.id,
      b.booking_number,
      b.service_type,
      b.vehicle_type_id,
      b.pickup_address,
      b.pickup_latitude,
      b.pickup_longitude,
      b.drop_address,
      b.drop_latitude,
      b.drop_longitude,
      b.user_offered_fare,
      b.final_fare,
      b.vendor_id,
      b.driver_id,
      b.vehicle_id,
      b.status,
      b.created_at,
      b.updated_at,

      vt.vehicle_name,

      v.vendor_name,

      d.full_name AS driver_name,
      d.mobile AS driver_mobile,
      d.profile_image_url AS driver_image,

      ve.make,
      ve.model,
      ve.model_year,
      ve.registration_number,
      ve.color

    FROM bookings AS b

    INNER JOIN vehicle_types AS vt
      ON vt.id = b.vehicle_type_id

    LEFT JOIN vendors AS v
      ON v.id = b.vendor_id

    LEFT JOIN drivers AS d
      ON d.id = b.driver_id

    LEFT JOIN vehicles AS ve
      ON ve.id = b.vehicle_id

    WHERE b.user_id = :userId
      AND b.status IN (
        'searching_vendor',
        'counter_offer_pending',
        'vendor_accepted',
        'waiting_for_driver',
        'confirmed',
        'driver_on_the_way',
        'driver_arrived',
        'ride_started'
      )

    ORDER BY b.created_at DESC
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    userId
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Complete User Profile
|--------------------------------------------------------------------------
*/

const getCompleteProfile = async (userId) => {
  const user = await findById(userId);

  if (!user) {
    return null;
  }

  const [addresses, currentBooking] =
    await Promise.all([
      getAddresses(userId),
      getCurrentBooking(userId)
    ]);

  return {
    ...user,
    addresses,
    current_booking: currentBooking
  };
};

module.exports = {
  findByMobile,
  findByEmail,
  findByLoginIdentifier,
  findById,
  findActiveById,
  create,
  updateLastLogin,
  updatePasswordHash,
  markMobileVerified,
  updateStatus,
  mobileExists,
  emailExists,
  getAddresses,
  getCurrentBooking,
  getCompleteProfile
};