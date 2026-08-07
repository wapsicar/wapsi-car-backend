const database = require("../../../config/database");

/*
|--------------------------------------------------------------------------
| Common Driver Authentication Select
|--------------------------------------------------------------------------
*/

const driverAuthSelect = `
  SELECT
    d.id,
    d.vendor_id,
    d.full_name,
    d.father_name,
    d.mobile,
    d.email,
    d.password_hash,
    d.cnic,
    d.cnic_expiry_date,
    d.driving_licence_number,
    d.licence_expiry_date,
    d.address,
    d.city_id,
    d.profile_image_url,
    d.status,
    d.availability_status,
    d.approved_at,
    d.approved_by_admin_id,
    d.last_login_at,
    d.created_at,
    d.updated_at,

    v.vendor_name,
    v.owner_name AS vendor_owner_name,
    v.mobile AS vendor_mobile,
    v.email AS vendor_email,
    v.status AS vendor_status,

    c.city_name,
    c.province_name

  FROM drivers AS d

  INNER JOIN vendors AS v
    ON v.id = d.vendor_id

  INNER JOIN cities AS c
    ON c.id = d.city_id
`;

/*
|--------------------------------------------------------------------------
| Find Driver by Email
|--------------------------------------------------------------------------
*/

const findByEmail = async (email) => {
  const sql = `
    ${driverAuthSelect}
    WHERE LOWER(d.email) = LOWER(:email)
      AND d.deleted_at IS NULL
      AND v.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    email
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Driver by Mobile
|--------------------------------------------------------------------------
*/

const findByMobile = async (mobile) => {
  const sql = `
    ${driverAuthSelect}
    WHERE d.mobile = :mobile
      AND d.deleted_at IS NULL
      AND v.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    mobile
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Driver by Email or Mobile
|--------------------------------------------------------------------------
*/

const findByLoginIdentifier = async (identifier) => {
  const sql = `
    ${driverAuthSelect}
    WHERE (
      LOWER(d.email) = LOWER(:identifier)
      OR d.mobile = :identifier
    )
      AND d.deleted_at IS NULL
      AND v.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    identifier
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Driver by ID
|--------------------------------------------------------------------------
*/

const findById = async (driverId) => {
  const sql = `
    ${driverAuthSelect}
    WHERE d.id = :driverId
      AND d.deleted_at IS NULL
      AND v.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    driverId
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Active Driver by ID
|--------------------------------------------------------------------------
| Refresh token aur protected driver session ke liye.
*/

const findActiveById = async (driverId) => {
  const sql = `
    ${driverAuthSelect}
    WHERE d.id = :driverId
      AND d.status = 'approved'
      AND d.deleted_at IS NULL
      AND v.status = 'active'
      AND v.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    driverId
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Driver Authentication Profile
|--------------------------------------------------------------------------
*/

const getAuthenticationProfile = async (driverId) => {
  return findById(driverId);
};

/*
|--------------------------------------------------------------------------
| Update Last Login
|--------------------------------------------------------------------------
*/

const updateLastLogin = async (driverId) => {
  const sql = `
    UPDATE drivers
    SET last_login_at = NOW()
    WHERE id = :driverId
      AND deleted_at IS NULL
  `;

  const result = await database.query(sql, {
    driverId
  });

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| Update Password Hash
|--------------------------------------------------------------------------
*/

const updatePasswordHash = async ({
  driverId,
  passwordHash
}) => {
  const sql = `
    UPDATE drivers
    SET
      password_hash = :passwordHash,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = :driverId
      AND deleted_at IS NULL
  `;

  const result = await database.query(sql, {
    driverId,
    passwordHash
  });

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| Update Availability Status
|--------------------------------------------------------------------------
*/

const updateAvailabilityStatus = async ({
  driverId,
  availabilityStatus
}) => {
  const sql = `
    UPDATE drivers
    SET
      availability_status = :availabilityStatus,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = :driverId
      AND deleted_at IS NULL
  `;

  const result = await database.query(sql, {
    driverId,
    availabilityStatus
  });

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| Check Email Exists
|--------------------------------------------------------------------------
*/

const emailExists = async (
  email,
  excludeDriverId = null
) => {
  const sql = `
    SELECT id
    FROM drivers
    WHERE LOWER(email) = LOWER(:email)
      AND deleted_at IS NULL
      AND (
        :excludeDriverId IS NULL
        OR id <> :excludeDriverId
      )
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    email,
    excludeDriverId
  });

  return Boolean(rows[0]);
};

/*
|--------------------------------------------------------------------------
| Check Mobile Exists
|--------------------------------------------------------------------------
*/

const mobileExists = async (
  mobile,
  excludeDriverId = null
) => {
  const sql = `
    SELECT id
    FROM drivers
    WHERE mobile = :mobile
      AND deleted_at IS NULL
      AND (
        :excludeDriverId IS NULL
        OR id <> :excludeDriverId
      )
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    mobile,
    excludeDriverId
  });

  return Boolean(rows[0]);
};

/*
|--------------------------------------------------------------------------
| Check CNIC Exists
|--------------------------------------------------------------------------
*/

const cnicExists = async (
  cnic,
  excludeDriverId = null
) => {
  const sql = `
    SELECT id
    FROM drivers
    WHERE cnic = :cnic
      AND deleted_at IS NULL
      AND (
        :excludeDriverId IS NULL
        OR id <> :excludeDriverId
      )
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    cnic,
    excludeDriverId
  });

  return Boolean(rows[0]);
};

/*
|--------------------------------------------------------------------------
| Check Driving Licence Exists
|--------------------------------------------------------------------------
*/

const licenceExists = async (
  licenceNumber,
  excludeDriverId = null
) => {
  const sql = `
    SELECT id
    FROM drivers
    WHERE driving_licence_number = :licenceNumber
      AND deleted_at IS NULL
      AND (
        :excludeDriverId IS NULL
        OR id <> :excludeDriverId
      )
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    licenceNumber,
    excludeDriverId
  });

  return Boolean(rows[0]);
};

/*
|--------------------------------------------------------------------------
| Get Driver Documents
|--------------------------------------------------------------------------
*/

const getDocuments = async (driverId) => {
  const sql = `
    SELECT
      id,
      driver_id,
      document_type,
      document_number,
      file_url,
      expiry_date,
      verification_status,
      verified_by_admin_id,
      verified_at,
      created_at,
      updated_at
    FROM driver_documents
    WHERE driver_id = :driverId
    ORDER BY document_type ASC, created_at DESC
  `;

  return database.query(sql, {
    driverId
  });
};

/*
|--------------------------------------------------------------------------
| Get Active Booking Assignment
|--------------------------------------------------------------------------
| Driver app home screen aur current ride ke liye.
*/

const getActiveAssignment = async (driverId) => {
  const sql = `
    SELECT
      ba.id AS assignment_id,
      ba.booking_id,
      ba.vendor_id,
      ba.driver_id,
      ba.vehicle_id,
      ba.commission_amount,
      ba.assigned_at,
      ba.status AS assignment_status,

      b.booking_number,
      b.service_type,
      b.pickup_address,
      b.pickup_latitude,
      b.pickup_longitude,
      b.drop_address,
      b.drop_latitude,
      b.drop_longitude,
      b.final_fare,
      b.status AS booking_status,
      b.created_at AS booking_created_at,

      vt.vehicle_name AS vehicle_type,
      ve.make,
      ve.model,
      ve.model_year,
      ve.registration_number,
      ve.color

    FROM booking_assignments AS ba

    INNER JOIN bookings AS b
      ON b.id = ba.booking_id

    INNER JOIN vehicles AS ve
      ON ve.id = ba.vehicle_id

    INNER JOIN vehicle_types AS vt
      ON vt.id = ve.vehicle_type_id

    WHERE ba.driver_id = :driverId
      AND ba.status = 'active'
      AND b.status IN (
        'confirmed',
        'driver_on_the_way',
        'driver_arrived',
        'ride_started'
      )

    ORDER BY ba.assigned_at DESC
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    driverId
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Complete Driver Profile
|--------------------------------------------------------------------------
*/

const getCompleteProfile = async (driverId) => {
  const driver = await findById(driverId);

  if (!driver) {
    return null;
  }

  const [documents, activeAssignment] =
    await Promise.all([
      getDocuments(driverId),
      getActiveAssignment(driverId)
    ]);

  return {
    ...driver,
    documents,
    active_assignment: activeAssignment
  };
};

module.exports = {
  findByEmail,
  findByMobile,
  findByLoginIdentifier,
  findById,
  findActiveById,
  getAuthenticationProfile,
  getCompleteProfile,
  updateLastLogin,
  updatePasswordHash,
  updateAvailabilityStatus,
  emailExists,
  mobileExists,
  cnicExists,
  licenceExists,
  getDocuments,
  getActiveAssignment
};