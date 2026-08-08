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
| Create Driver
|--------------------------------------------------------------------------
*/

const create = async (
  {
    vendorId,
    fullName,
    fatherName = null,
    mobile,
    email = null,
    passwordHash = null,
    cnic,
    cnicExpiryDate = null,
    drivingLicenceNumber,
    licenceExpiryDate = null,
    address = null,
    cityId = null,
    profileImageUrl = null,
    status = "pending",
    availabilityStatus = "offline"
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        INSERT INTO drivers (
          vendor_id,
          full_name,
          father_name,
          mobile,
          email,
          password_hash,
          cnic,
          cnic_expiry_date,
          driving_licence_number,
          licence_expiry_date,
          address,
          city_id,
          profile_image_url,
          status,
          availability_status,
          created_at,
          updated_at
        )
        VALUES (
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?,
          NOW(), NOW()
        )
      `,
      [
        vendorId,
        fullName,
        fatherName,
        mobile,
        email,
        passwordHash,
        cnic,
        cnicExpiryDate,
        drivingLicenceNumber,
        licenceExpiryDate,
        address,
        cityId,
        profileImageUrl,
        status,
        availabilityStatus
      ]
    );

  return findById(
    result.insertId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Find Driver by ID
|--------------------------------------------------------------------------
*/

const findById = async (
  driverId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          d.*
        FROM drivers d
        WHERE d.id = ?
          AND d.deleted_at IS NULL
        LIMIT 1
      `,
      [driverId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Driver by ID for Update
|--------------------------------------------------------------------------
*/

const findByIdForUpdate = async (
  driverId,
  connection
) => {
  if (!connection) {
    throw new Error(
      "Database transaction connection is required"
    );
  }

  const [rows] =
    await connection.execute(
      `
        SELECT
          d.*
        FROM drivers d
        WHERE d.id = ?
          AND d.deleted_at IS NULL
        LIMIT 1
        FOR UPDATE
      `,
      [driverId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Driver Complete Details
|--------------------------------------------------------------------------
*/

const getDetailsById = async (
  driverId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          d.*,

          v.vendor_name,
          v.owner_name
            AS vendor_owner_name,
          v.mobile
            AS vendor_mobile,
          v.email
            AS vendor_email,

          c.city_name,
          c.province_name,

          a.name
            AS approved_by_admin_name

        FROM drivers d

        INNER JOIN vendors v
          ON v.id = d.vendor_id

        LEFT JOIN cities c
          ON c.id = d.city_id

        LEFT JOIN admins a
          ON a.id =
            d.approved_by_admin_id

        WHERE d.id = ?
          AND d.deleted_at IS NULL

        LIMIT 1
      `,
      [driverId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Driver by Mobile
|--------------------------------------------------------------------------
*/

const findByMobile = async (
  mobile,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          d.*
        FROM drivers d
        WHERE d.mobile = ?
          AND d.deleted_at IS NULL
        LIMIT 1
      `,
      [mobile]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Driver by Email
|--------------------------------------------------------------------------
*/

const findByEmail = async (
  email,
  connection = null
) => {
  if (!email) {
    return null;
  }

  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          d.*
        FROM drivers d
        WHERE d.email = ?
          AND d.deleted_at IS NULL
        LIMIT 1
      `,
      [email]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Driver by CNIC
|--------------------------------------------------------------------------
*/

const findByCnic = async (
  cnic,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          d.*
        FROM drivers d
        WHERE d.cnic = ?
          AND d.deleted_at IS NULL
        LIMIT 1
      `,
      [cnic]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Driver by Driving Licence
|--------------------------------------------------------------------------
*/

const findByDrivingLicenceNumber =
  async (
    drivingLicenceNumber,
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [rows] =
      await executor.execute(
        `
          SELECT
            d.*
          FROM drivers d
          WHERE
            d.driving_licence_number = ?
            AND d.deleted_at IS NULL
          LIMIT 1
        `,
        [drivingLicenceNumber]
      );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Find Vendor-Owned Driver
|--------------------------------------------------------------------------
*/

const findVendorDriverById = async (
  {
    driverId,
    vendorId
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          d.*
        FROM drivers d
        WHERE d.id = ?
          AND d.vendor_id = ?
          AND d.deleted_at IS NULL
        LIMIT 1
      `,
      [
        driverId,
        vendorId
      ]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Vendor-Owned Driver for Update
|--------------------------------------------------------------------------
*/

const findVendorDriverForUpdate =
  async (
    {
      driverId,
      vendorId
    },
    connection
  ) => {
    if (!connection) {
      throw new Error(
        "Database transaction connection is required"
      );
    }

    const [rows] =
      await connection.execute(
        `
          SELECT
            d.*
          FROM drivers d
          WHERE d.id = ?
            AND d.vendor_id = ?
            AND d.deleted_at IS NULL
          LIMIT 1
          FOR UPDATE
        `,
        [
          driverId,
          vendorId
        ]
      );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Find Available Vendor Driver for Assignment
|--------------------------------------------------------------------------
*/

const findAvailableForAssignment =
  async (
    {
      driverId,
      vendorId
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [rows] =
      await executor.execute(
        `
          SELECT
            d.*
          FROM drivers d
          WHERE d.id = ?
            AND d.vendor_id = ?
            AND d.status = 'approved'
            AND d.availability_status =
              'available'
            AND d.deleted_at IS NULL
          LIMIT 1
        `,
        [
          driverId,
          vendorId
        ]
      );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Find Available Vendor Driver for Update
|--------------------------------------------------------------------------
*/

const findAvailableForAssignmentForUpdate =
  async (
    {
      driverId,
      vendorId
    },
    connection
  ) => {
    if (!connection) {
      throw new Error(
        "Database transaction connection is required"
      );
    }

    const [rows] =
      await connection.execute(
        `
          SELECT
            d.*
          FROM drivers d
          WHERE d.id = ?
            AND d.vendor_id = ?
            AND d.status = 'approved'
            AND d.availability_status =
              'available'
            AND d.deleted_at IS NULL
          LIMIT 1
          FOR UPDATE
        `,
        [
          driverId,
          vendorId
        ]
      );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Mobile Exists
|--------------------------------------------------------------------------
*/

const mobileExists = async (
  mobile,
  excludedDriverId = null,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      id
    FROM drivers
    WHERE mobile = ?
      AND deleted_at IS NULL
  `;

  const values = [mobile];

  if (excludedDriverId) {
    sql += `
      AND id <> ?
    `;

    values.push(
      excludedDriverId
    );
  }

  sql += `
    LIMIT 1
  `;

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return rows.length > 0;
};

/*
|--------------------------------------------------------------------------
| Email Exists
|--------------------------------------------------------------------------
*/

const emailExists = async (
  email,
  excludedDriverId = null,
  connection = null
) => {
  if (!email) {
    return false;
  }

  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      id
    FROM drivers
    WHERE email = ?
      AND deleted_at IS NULL
  `;

  const values = [email];

  if (excludedDriverId) {
    sql += `
      AND id <> ?
    `;

    values.push(
      excludedDriverId
    );
  }

  sql += `
    LIMIT 1
  `;

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return rows.length > 0;
};

/*
|--------------------------------------------------------------------------
| CNIC Exists
|--------------------------------------------------------------------------
*/

const cnicExists = async (
  cnic,
  excludedDriverId = null,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      id
    FROM drivers
    WHERE cnic = ?
      AND deleted_at IS NULL
  `;

  const values = [cnic];

  if (excludedDriverId) {
    sql += `
      AND id <> ?
    `;

    values.push(
      excludedDriverId
    );
  }

  sql += `
    LIMIT 1
  `;

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return rows.length > 0;
};

/*
|--------------------------------------------------------------------------
| Driving Licence Exists
|--------------------------------------------------------------------------
*/

const drivingLicenceExists =
  async (
    drivingLicenceNumber,
    excludedDriverId = null,
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    let sql = `
      SELECT
        id
      FROM drivers
      WHERE driving_licence_number = ?
        AND deleted_at IS NULL
    `;

    const values = [
      drivingLicenceNumber
    ];

    if (excludedDriverId) {
      sql += `
        AND id <> ?
      `;

      values.push(
        excludedDriverId
      );
    }

    sql += `
      LIMIT 1
    `;

    const [rows] =
      await executor.execute(
        sql,
        values
      );

    return rows.length > 0;
  };

/*
|--------------------------------------------------------------------------
| Update Driver
|--------------------------------------------------------------------------
*/

const update = async (
  {
    driverId,
    vendorId,
    fullName,
    fatherName,
    mobile,
    email,
    cnic,
    cnicExpiryDate,
    drivingLicenceNumber,
    licenceExpiryDate,
    address,
    cityId,
    profileImageUrl
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE drivers
        SET
          vendor_id = ?,
          full_name = ?,
          father_name = ?,
          mobile = ?,
          email = ?,
          cnic = ?,
          cnic_expiry_date = ?,
          driving_licence_number = ?,
          licence_expiry_date = ?,
          address = ?,
          city_id = ?,
          profile_image_url = ?,
          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [
        vendorId,
        fullName,
        fatherName,
        mobile,
        email,
        cnic,
        cnicExpiryDate,
        drivingLicenceNumber,
        licenceExpiryDate,
        address,
        cityId,
        profileImageUrl,
        driverId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Password
|--------------------------------------------------------------------------
*/

const updatePassword = async (
  {
    driverId,
    passwordHash
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE drivers
        SET
          password_hash = ?,
          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [
        passwordHash,
        driverId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Last Login
|--------------------------------------------------------------------------
*/

const updateLastLogin = async (
  driverId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE drivers
        SET
          last_login_at = NOW(),
          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [driverId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Current City
|--------------------------------------------------------------------------
*/

const updateCity = async (
  {
    driverId,
    cityId
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE drivers
        SET
          city_id = ?,
          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [
        cityId,
        driverId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Approval Status
|--------------------------------------------------------------------------
*/

const updateStatus = async (
  {
    driverId,
    status,
    approvedByAdminId = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const approvedAtValue =
    status === "approved";

  const [result] =
    await executor.execute(
      `
        UPDATE drivers
        SET
          status = ?,
          approved_at =
            CASE
              WHEN ? = 1
              THEN NOW()
              ELSE approved_at
            END,
          approved_by_admin_id =
            CASE
              WHEN ? = 1
              THEN ?
              ELSE approved_by_admin_id
            END,
          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [
        status,
        approvedAtValue ? 1 : 0,
        approvedAtValue ? 1 : 0,
        approvedByAdminId,
        driverId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Availability Status
|--------------------------------------------------------------------------
*/

const updateAvailabilityStatus =
  async (
    {
      driverId,
      availabilityStatus
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [result] =
      await executor.execute(
        `
          UPDATE drivers
          SET
            availability_status = ?,
            updated_at = NOW()
          WHERE id = ?
            AND deleted_at IS NULL
        `,
        [
          availabilityStatus,
          driverId
        ]
      );

    return result;
  };

const hasActiveAssignment = async (driverId, connection = null) => {
  const executor = getExecutor(connection);
  const [rows] = await executor.execute(`
    SELECT ba.id
    FROM booking_assignments ba
    INNER JOIN bookings b ON b.id = ba.booking_id AND b.deleted_at IS NULL
    WHERE ba.driver_id = ? AND ba.status = 'active'
      AND b.status IN ('confirmed', 'driver_on_the_way', 'driver_arrived', 'ride_started')
    LIMIT 1
  `, [driverId]);
  return rows.length > 0;
};

/*
|--------------------------------------------------------------------------
| Mark Driver Available
|--------------------------------------------------------------------------
*/

const markAvailable = async (
  driverId,
  connection = null
) => {
  return updateAvailabilityStatus(
    {
      driverId,
      availabilityStatus:
        "available"
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Mark Driver Busy
|--------------------------------------------------------------------------
*/

const markBusy = async (
  driverId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE drivers
        SET
          availability_status = 'busy',
          updated_at = NOW()
        WHERE id = ?
          AND status = 'approved'
          AND availability_status =
            'available'
          AND deleted_at IS NULL
      `,
      [driverId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Mark Driver Offline
|--------------------------------------------------------------------------
*/

const markOffline = async (
  driverId,
  connection = null
) => {
  return updateAvailabilityStatus(
    {
      driverId,
      availabilityStatus:
        "offline"
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Block Driver
|--------------------------------------------------------------------------
*/

const block = async (
  driverId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE drivers
        SET
          status = 'blocked',
          availability_status =
            'blocked',
          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [driverId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Unblock Driver
|--------------------------------------------------------------------------
*/

const unblock = async (
  driverId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE drivers
        SET
          status = 'approved',
          availability_status =
            'offline',
          updated_at = NOW()
        WHERE id = ?
          AND status = 'blocked'
          AND deleted_at IS NULL
      `,
      [driverId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| List Drivers
|--------------------------------------------------------------------------
*/

const list = async (
  {
    vendorId = null,
    cityId = null,
    status = null,
    availabilityStatus = null,
    search = null,
    limit = 20,
    offset = 0
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const conditions = [
    "d.deleted_at IS NULL"
  ];

  const values = [];

  if (vendorId) {
    conditions.push(
      "d.vendor_id = ?"
    );
    values.push(vendorId);
  }

  if (cityId) {
    conditions.push(
      "d.city_id = ?"
    );
    values.push(cityId);
  }

  if (status) {
    conditions.push(
      "d.status = ?"
    );
    values.push(status);
  }

  if (availabilityStatus) {
    conditions.push(
      "d.availability_status = ?"
    );
    values.push(
      availabilityStatus
    );
  }

  if (search) {
    conditions.push(`
      (
        d.full_name LIKE ?
        OR d.mobile LIKE ?
        OR d.email LIKE ?
        OR d.cnic LIKE ?
        OR d.driving_licence_number
          LIKE ?
      )
    `);

    const searchValue =
      `%${search}%`;

    values.push(
      searchValue,
      searchValue,
      searchValue,
      searchValue,
      searchValue
    );
  }

  values.push(
    Number(limit),
    Number(offset)
  );

  const [rows] =
    await executor.execute(
      `
        SELECT
          d.*,

          v.vendor_name,

          c.city_name,
          c.province_name

        FROM drivers d

        INNER JOIN vendors v
          ON v.id = d.vendor_id

        LEFT JOIN cities c
          ON c.id = d.city_id

        WHERE
          ${conditions.join(
            "\n AND "
          )}

        ORDER BY d.id DESC

        LIMIT ?
        OFFSET ?
      `,
      values
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Count Drivers
|--------------------------------------------------------------------------
*/

const count = async (
  {
    vendorId = null,
    cityId = null,
    status = null,
    availabilityStatus = null,
    search = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const conditions = [
    "deleted_at IS NULL"
  ];

  const values = [];

  if (vendorId) {
    conditions.push(
      "vendor_id = ?"
    );
    values.push(vendorId);
  }

  if (cityId) {
    conditions.push(
      "city_id = ?"
    );
    values.push(cityId);
  }

  if (status) {
    conditions.push(
      "status = ?"
    );
    values.push(status);
  }

  if (availabilityStatus) {
    conditions.push(
      "availability_status = ?"
    );
    values.push(
      availabilityStatus
    );
  }

  if (search) {
    conditions.push(`
      (
        full_name LIKE ?
        OR mobile LIKE ?
        OR email LIKE ?
        OR cnic LIKE ?
        OR driving_licence_number
          LIKE ?
      )
    `);

    const searchValue =
      `%${search}%`;

    values.push(
      searchValue,
      searchValue,
      searchValue,
      searchValue,
      searchValue
    );
  }

  const [rows] =
    await executor.execute(
      `
        SELECT
          COUNT(*) AS total
        FROM drivers
        WHERE
          ${conditions.join(
            "\n AND "
          )}
      `,
      values
    );

  return Number(
    rows[0]?.total || 0
  );
};

/*
|--------------------------------------------------------------------------
| Soft Delete Driver
|--------------------------------------------------------------------------
*/

const softDelete = async (
  driverId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE drivers
        SET
          status = 'inactive',
          availability_status =
            'offline',
          deleted_at = NOW(),
          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [driverId]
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
  findByIdForUpdate,
  getDetailsById,

  findByMobile,
  findByEmail,
  findByCnic,
  findByDrivingLicenceNumber,

  findVendorDriverById,
  findVendorDriverForUpdate,

  findAvailableForAssignment,
  findAvailableForAssignmentForUpdate,

  mobileExists,
  emailExists,
  cnicExists,
  drivingLicenceExists,

  update,
  updatePassword,
  updateLastLogin,
  updateCity,
  updateStatus,
  updateAvailabilityStatus,
  hasActiveAssignment,

  markAvailable,
  markBusy,
  markOffline,

  block,
  unblock,

  list,
  count,

  softDelete
};
