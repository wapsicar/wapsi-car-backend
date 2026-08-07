const database = require(
  "../../../config/database"
);

/*
|--------------------------------------------------------------------------
| Database Executor
|--------------------------------------------------------------------------
| Transaction connection di gayi ho to query us connection par chalegi.
| Warna default MySQL pool use hoga.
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
| Create Vehicle
|--------------------------------------------------------------------------
*/

const create = async (
  {
    vendorId,
    vehicleTypeId,

    make,
    model,
    modelYear = null,

    registrationNumber,
    color = null,
    ownerName = null,
    seatingCapacity = null,

    acStatus = "available",

    frontImageUrl = null,
    backImageUrl = null,

    status = "pending",
    availabilityStatus =
      "inactive"
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        INSERT INTO vehicles (
          vendor_id,
          vehicle_type_id,

          make,
          model,
          model_year,

          registration_number,
          color,
          owner_name,
          seating_capacity,

          ac_status,

          front_image_url,
          back_image_url,

          status,
          availability_status,

          created_at,
          updated_at
        )
        VALUES (
          ?, ?,
          ?, ?, ?,
          ?, ?, ?, ?,
          ?,
          ?, ?,
          ?, ?,
          NOW(),
          NOW()
        )
      `,
      [
        vendorId,
        vehicleTypeId,

        make,
        model,
        modelYear,

        registrationNumber,
        color,
        ownerName,
        seatingCapacity,

        acStatus,

        frontImageUrl,
        backImageUrl,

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
| Find Vehicle by ID
|--------------------------------------------------------------------------
*/

const findById = async (
  vehicleId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          vh.*
        FROM vehicles vh
        WHERE vh.id = ?
          AND vh.deleted_at IS NULL
        LIMIT 1
      `,
      [vehicleId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Vehicle by ID for Update
|--------------------------------------------------------------------------
| Assignment transaction mein row-level lock ke liye.
|--------------------------------------------------------------------------
*/

const findByIdForUpdate = async (
  vehicleId,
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
          vh.*
        FROM vehicles vh
        WHERE vh.id = ?
          AND vh.deleted_at IS NULL
        LIMIT 1
        FOR UPDATE
      `,
      [vehicleId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Complete Vehicle Details
|--------------------------------------------------------------------------
*/

const getDetailsById = async (
  vehicleId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          vh.*,

          vt.vehicle_name
            AS vehicle_type_name,

          v.vendor_name,
          v.owner_name
            AS vendor_owner_name,
          v.mobile
            AS vendor_mobile,
          v.email
            AS vendor_email,

          a.full_name
            AS approved_by_admin_name

        FROM vehicles vh

        INNER JOIN vehicle_types vt
          ON vt.id =
            vh.vehicle_type_id

        INNER JOIN vendors v
          ON v.id = vh.vendor_id

        LEFT JOIN admins a
          ON a.id =
            vh.approved_by_admin_id

        WHERE vh.id = ?
          AND vh.deleted_at IS NULL

        LIMIT 1
      `,
      [vehicleId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Vehicle by Registration Number
|--------------------------------------------------------------------------
*/

const findByRegistrationNumber =
  async (
    registrationNumber,
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [rows] =
      await executor.execute(
        `
          SELECT
            vh.*
          FROM vehicles vh
          WHERE
            vh.registration_number = ?
            AND vh.deleted_at IS NULL
          LIMIT 1
        `,
        [registrationNumber]
      );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Find Vendor-Owned Vehicle
|--------------------------------------------------------------------------
*/

const findVendorVehicleById =
  async (
    {
      vehicleId,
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
            vh.*
          FROM vehicles vh
          WHERE vh.id = ?
            AND vh.vendor_id = ?
            AND vh.deleted_at IS NULL
          LIMIT 1
        `,
        [
          vehicleId,
          vendorId
        ]
      );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Find Vendor-Owned Vehicle for Update
|--------------------------------------------------------------------------
*/

const findVendorVehicleForUpdate =
  async (
    {
      vehicleId,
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
            vh.*
          FROM vehicles vh
          WHERE vh.id = ?
            AND vh.vendor_id = ?
            AND vh.deleted_at IS NULL
          LIMIT 1
          FOR UPDATE
        `,
        [
          vehicleId,
          vendorId
        ]
      );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Find Available Vehicle for Assignment
|--------------------------------------------------------------------------
| Vehicle:
| - vendor ka hona chahiye
| - approved hona chahiye
| - available hona chahiye
| - AC working/available hona chahiye
| - booking ke requested vehicle type se match karna chahiye
|--------------------------------------------------------------------------
*/

const findAvailableForAssignment =
  async (
    {
      vehicleId,
      vendorId,
      vehicleTypeId = null
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    let sql = `
      SELECT
        vh.*
      FROM vehicles vh
      WHERE vh.id = ?
        AND vh.vendor_id = ?
        AND vh.status = 'approved'
        AND vh.availability_status =
          'available'
        AND vh.ac_status = 'available'
        AND vh.deleted_at IS NULL
    `;

    const values = [
      vehicleId,
      vendorId
    ];

    if (vehicleTypeId) {
      sql += `
        AND vh.vehicle_type_id = ?
      `;

      values.push(
        vehicleTypeId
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

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Find Available Vehicle for Assignment for Update
|--------------------------------------------------------------------------
| Transaction ke andar vehicle ko lock karega taake ek hi vehicle do
| concurrent bookings ko assign na ho.
|--------------------------------------------------------------------------
*/

const findAvailableForAssignmentForUpdate =
  async (
    {
      vehicleId,
      vendorId,
      vehicleTypeId = null
    },
    connection
  ) => {
    if (!connection) {
      throw new Error(
        "Database transaction connection is required"
      );
    }

    let sql = `
      SELECT
        vh.*
      FROM vehicles vh
      WHERE vh.id = ?
        AND vh.vendor_id = ?
        AND vh.status = 'approved'
        AND vh.availability_status =
          'available'
        AND vh.ac_status = 'available'
        AND vh.deleted_at IS NULL
    `;

    const values = [
      vehicleId,
      vendorId
    ];

    if (vehicleTypeId) {
      sql += `
        AND vh.vehicle_type_id = ?
      `;

      values.push(
        vehicleTypeId
      );
    }

    sql += `
      LIMIT 1
      FOR UPDATE
    `;

    const [rows] =
      await connection.execute(
        sql,
        values
      );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Registration Number Exists
|--------------------------------------------------------------------------
*/

const registrationNumberExists =
  async (
    registrationNumber,
    excludedVehicleId = null,
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    let sql = `
      SELECT
        id
      FROM vehicles
      WHERE registration_number = ?
        AND deleted_at IS NULL
    `;

    const values = [
      registrationNumber
    ];

    if (excludedVehicleId) {
      sql += `
        AND id <> ?
      `;

      values.push(
        excludedVehicleId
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
| Find Vendor Vehicles
|--------------------------------------------------------------------------
*/

const findByVendorId = async (
  vendorId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          vh.*,

          vt.vehicle_name
            AS vehicle_type_name

        FROM vehicles vh

        INNER JOIN vehicle_types vt
          ON vt.id =
            vh.vehicle_type_id

        WHERE vh.vendor_id = ?
          AND vh.deleted_at IS NULL

        ORDER BY
          vh.id DESC
      `,
      [vendorId]
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Find Vendor Available Vehicles
|--------------------------------------------------------------------------
*/

const findAvailableByVendorId =
  async (
    {
      vendorId,
      vehicleTypeId = null
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    let sql = `
      SELECT
        vh.*,

        vt.vehicle_name
          AS vehicle_type_name

      FROM vehicles vh

      INNER JOIN vehicle_types vt
        ON vt.id =
          vh.vehicle_type_id

      WHERE vh.vendor_id = ?
        AND vh.status = 'approved'
        AND vh.availability_status =
          'available'
        AND vh.ac_status = 'available'
        AND vh.deleted_at IS NULL
    `;

    const values = [
      vendorId
    ];

    if (vehicleTypeId) {
      sql += `
        AND vh.vehicle_type_id = ?
      `;

      values.push(
        vehicleTypeId
      );
    }

    sql += `
      ORDER BY
        vh.make ASC,
        vh.model ASC,
        vh.registration_number ASC
    `;

    const [rows] =
      await executor.execute(
        sql,
        values
      );

    return rows;
  };

/*
|--------------------------------------------------------------------------
| Get Vehicle Current Active Assignment
|--------------------------------------------------------------------------
*/

const getCurrentAssignment = async (
  vehicleId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          ba.*,

          b.booking_number,
          b.service_type,
          b.status
            AS booking_status,

          d.full_name
            AS driver_name,
          d.mobile
            AS driver_mobile

        FROM booking_assignments ba

        INNER JOIN bookings b
          ON b.id = ba.booking_id
          AND b.deleted_at IS NULL

        INNER JOIN drivers d
          ON d.id = ba.driver_id
          AND d.deleted_at IS NULL

        WHERE ba.vehicle_id = ?
          AND ba.status = 'active'
          AND b.status IN (
            'confirmed',
            'driver_on_the_way',
            'driver_arrived',
            'ride_started'
          )

        ORDER BY
          ba.assigned_at DESC,
          ba.id DESC

        LIMIT 1
      `,
      [vehicleId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Vehicle Has Active Booking
|--------------------------------------------------------------------------
*/

const hasActiveBooking = async (
  vehicleId,
  connection = null
) => {
  const assignment =
    await getCurrentAssignment(
      vehicleId,
      connection
    );

  return Boolean(assignment);
};

/*
|--------------------------------------------------------------------------
| Find Vehicles by Type
|--------------------------------------------------------------------------
*/

const findByVehicleTypeId =
  async (
    {
      vehicleTypeId,
      vendorId = null,
      onlyAvailable = false
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const conditions = [
      "vh.vehicle_type_id = ?",
      "vh.deleted_at IS NULL"
    ];

    const values = [
      vehicleTypeId
    ];

    if (vendorId) {
      conditions.push(
        "vh.vendor_id = ?"
      );

      values.push(
        vendorId
      );
    }

    if (onlyAvailable) {
      conditions.push(
        "vh.status = 'approved'"
      );

      conditions.push(
        "vh.availability_status = 'available'"
      );

      conditions.push(
        "vh.ac_status = 'available'"
      );
    }

    const [rows] =
      await executor.execute(
        `
          SELECT
            vh.*,

            vt.vehicle_name
              AS vehicle_type_name,

            v.vendor_name

          FROM vehicles vh

          INNER JOIN vehicle_types vt
            ON vt.id =
              vh.vehicle_type_id

          INNER JOIN vendors v
            ON v.id = vh.vendor_id

          WHERE
            ${conditions.join(
              "\n AND "
            )}

          ORDER BY
            vh.id DESC
        `,
        values
      );

    return rows;
  };

/*
|--------------------------------------------------------------------------
| Count Vendor Vehicles by Availability
|--------------------------------------------------------------------------
*/

const countVendorVehiclesByAvailability =
  async (
    {
      vendorId,
      availabilityStatus = null
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    let sql = `
      SELECT
        COUNT(*) AS total
      FROM vehicles
      WHERE vendor_id = ?
        AND deleted_at IS NULL
    `;

    const values = [
      vendorId
    ];

    if (availabilityStatus) {
      sql += `
        AND availability_status = ?
      `;

      values.push(
        availabilityStatus
      );
    }

    const [rows] =
      await executor.execute(
        sql,
        values
      );

    return Number(
      rows[0]?.total || 0
    );
  };

  /*
|--------------------------------------------------------------------------
| Update Vehicle
|--------------------------------------------------------------------------
*/

const update = async (
  {
    vehicleId,
    vendorId,
    vehicleTypeId,

    make,
    model,
    modelYear,

    registrationNumber,
    color,
    ownerName,
    seatingCapacity,

    acStatus,

    frontImageUrl,
    backImageUrl
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vehicles
        SET
          vendor_id = ?,
          vehicle_type_id = ?,

          make = ?,
          model = ?,
          model_year = ?,

          registration_number = ?,
          color = ?,
          owner_name = ?,
          seating_capacity = ?,

          ac_status = ?,

          front_image_url = ?,
          back_image_url = ?,

          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [
        vendorId,
        vehicleTypeId,

        make,
        model,
        modelYear,

        registrationNumber,
        color,
        ownerName,
        seatingCapacity,

        acStatus,

        frontImageUrl,
        backImageUrl,

        vehicleId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Vehicle Approval Status
|--------------------------------------------------------------------------
*/

const updateStatus = async (
  {
    vehicleId,
    status,
    approvedByAdminId = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const isApproved =
    status === "approved";

  const [result] =
    await executor.execute(
      `
        UPDATE vehicles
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

          availability_status =
            CASE
              WHEN ? = 'approved'
                AND availability_status =
                  'inactive'
              THEN 'available'

              WHEN ? IN (
                'blocked',
                'inactive',
                'pending'
              )
              THEN 'inactive'

              ELSE availability_status
            END,

          updated_at = NOW()

        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [
        status,

        isApproved ? 1 : 0,

        isApproved ? 1 : 0,
        approvedByAdminId,

        status,
        status,

        vehicleId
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
      vehicleId,
      availabilityStatus
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [result] =
      await executor.execute(
        `
          UPDATE vehicles
          SET
            availability_status = ?,
            updated_at = NOW()
          WHERE id = ?
            AND deleted_at IS NULL
        `,
        [
          availabilityStatus,
          vehicleId
        ]
      );

    return result;
  };

/*
|--------------------------------------------------------------------------
| Mark Vehicle Available
|--------------------------------------------------------------------------
*/

const markAvailable = async (
  vehicleId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vehicles
        SET
          availability_status =
            'available',
          updated_at = NOW()
        WHERE id = ?
          AND status = 'approved'
          AND availability_status IN (
            'busy',
            'inactive'
          )
          AND deleted_at IS NULL
      `,
      [vehicleId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Mark Vehicle Busy
|--------------------------------------------------------------------------
| Atomic update hai. Sirf available vehicle busy hogi.
|--------------------------------------------------------------------------
*/

const markBusy = async (
  vehicleId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vehicles
        SET
          availability_status = 'busy',
          updated_at = NOW()
        WHERE id = ?
          AND status = 'approved'
          AND availability_status =
            'available'
          AND ac_status = 'available'
          AND deleted_at IS NULL
      `,
      [vehicleId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Mark Vehicle Inactive
|--------------------------------------------------------------------------
*/

const markInactive = async (
  vehicleId,
  connection = null
) => {
  return updateAvailabilityStatus(
    {
      vehicleId,
      availabilityStatus:
        "inactive"
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Block Vehicle
|--------------------------------------------------------------------------
*/

const block = async (
  vehicleId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vehicles
        SET
          status = 'blocked',
          availability_status =
            'blocked',
          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [vehicleId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Unblock Vehicle
|--------------------------------------------------------------------------
*/

const unblock = async (
  vehicleId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vehicles
        SET
          status = 'approved',
          availability_status =
            'available',
          updated_at = NOW()
        WHERE id = ?
          AND status = 'blocked'
          AND deleted_at IS NULL
      `,
      [vehicleId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update AC Status
|--------------------------------------------------------------------------
*/

const updateAcStatus = async (
  {
    vehicleId,
    acStatus
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vehicles
        SET
          ac_status = ?,

          availability_status =
            CASE
              WHEN ? = 'not_working'
                AND availability_status =
                  'available'
              THEN 'inactive'

              ELSE availability_status
            END,

          updated_at = NOW()

        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [
        acStatus,
        acStatus,
        vehicleId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Mark AC Available
|--------------------------------------------------------------------------
*/

const markAcAvailable = async (
  vehicleId,
  connection = null
) => {
  return updateAcStatus(
    {
      vehicleId,
      acStatus: "available"
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Mark AC Not Available
|--------------------------------------------------------------------------
*/

const markAcNotAvailable = async (
  vehicleId,
  connection = null
) => {
  return updateAcStatus(
    {
      vehicleId,
      acStatus: "not_available"
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Mark AC Not Working
|--------------------------------------------------------------------------
*/

const markAcNotWorking = async (
  vehicleId,
  connection = null
) => {
  return updateAcStatus(
    {
      vehicleId,
      acStatus: "not_working"
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Update Front Image
|--------------------------------------------------------------------------
*/

const updateFrontImage = async (
  {
    vehicleId,
    frontImageUrl
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vehicles
        SET
          front_image_url = ?,
          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [
        frontImageUrl,
        vehicleId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Back Image
|--------------------------------------------------------------------------
*/

const updateBackImage = async (
  {
    vehicleId,
    backImageUrl
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vehicles
        SET
          back_image_url = ?,
          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [
        backImageUrl,
        vehicleId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Vehicle Images
|--------------------------------------------------------------------------
*/

const updateImages = async (
  {
    vehicleId,
    frontImageUrl,
    backImageUrl
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vehicles
        SET
          front_image_url =
            COALESCE(
              ?,
              front_image_url
            ),

          back_image_url =
            COALESCE(
              ?,
              back_image_url
            ),

          updated_at = NOW()

        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [
        frontImageUrl,
        backImageUrl,
        vehicleId
      ]
    );

  return result;
};
/*
|--------------------------------------------------------------------------
| List Vehicles
|--------------------------------------------------------------------------
*/

const list = async (
  {
    vendorId = null,
    vehicleTypeId = null,
    status = null,
    availabilityStatus = null,
    acStatus = null,
    search = null,
    limit = 20,
    offset = 0
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const conditions = [
    "vh.deleted_at IS NULL"
  ];

  const values = [];

  if (vendorId) {
    conditions.push(
      "vh.vendor_id = ?"
    );

    values.push(
      vendorId
    );
  }

  if (vehicleTypeId) {
    conditions.push(
      "vh.vehicle_type_id = ?"
    );

    values.push(
      vehicleTypeId
    );
  }

  if (status) {
    conditions.push(
      "vh.status = ?"
    );

    values.push(
      status
    );
  }

  if (availabilityStatus) {
    conditions.push(
      "vh.availability_status = ?"
    );

    values.push(
      availabilityStatus
    );
  }

  if (acStatus) {
    conditions.push(
      "vh.ac_status = ?"
    );

    values.push(
      acStatus
    );
  }

  if (search) {
    conditions.push(`
      (
        vh.make LIKE ?
        OR vh.model LIKE ?
        OR vh.registration_number LIKE ?
        OR vh.owner_name LIKE ?
        OR v.vendor_name LIKE ?
        OR vt.vehicle_name LIKE ?
      )
    `);

    const searchValue =
      `%${search}%`;

    values.push(
      searchValue,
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
          vh.*,

          vt.vehicle_name
            AS vehicle_type_name,

          v.vendor_name,
          v.owner_name
            AS vendor_owner_name,
          v.mobile
            AS vendor_mobile

        FROM vehicles vh

        INNER JOIN vehicle_types vt
          ON vt.id =
            vh.vehicle_type_id

        INNER JOIN vendors v
          ON v.id = vh.vendor_id

        WHERE
          ${conditions.join(
            "\n AND "
          )}

        ORDER BY
          vh.id DESC

        LIMIT ?
        OFFSET ?
      `,
      values
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Count Vehicles
|--------------------------------------------------------------------------
*/

const count = async (
  {
    vendorId = null,
    vehicleTypeId = null,
    status = null,
    availabilityStatus = null,
    acStatus = null,
    search = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const conditions = [
    "vh.deleted_at IS NULL"
  ];

  const values = [];

  if (vendorId) {
    conditions.push(
      "vh.vendor_id = ?"
    );

    values.push(
      vendorId
    );
  }

  if (vehicleTypeId) {
    conditions.push(
      "vh.vehicle_type_id = ?"
    );

    values.push(
      vehicleTypeId
    );
  }

  if (status) {
    conditions.push(
      "vh.status = ?"
    );

    values.push(
      status
    );
  }

  if (availabilityStatus) {
    conditions.push(
      "vh.availability_status = ?"
    );

    values.push(
      availabilityStatus
    );
  }

  if (acStatus) {
    conditions.push(
      "vh.ac_status = ?"
    );

    values.push(
      acStatus
    );
  }

  if (search) {
    conditions.push(`
      (
        vh.make LIKE ?
        OR vh.model LIKE ?
        OR vh.registration_number LIKE ?
        OR vh.owner_name LIKE ?
        OR v.vendor_name LIKE ?
        OR vt.vehicle_name LIKE ?
      )
    `);

    const searchValue =
      `%${search}%`;

    values.push(
      searchValue,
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

        FROM vehicles vh

        INNER JOIN vehicle_types vt
          ON vt.id =
            vh.vehicle_type_id

        INNER JOIN vendors v
          ON v.id = vh.vendor_id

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
| List Vendor Vehicles
|--------------------------------------------------------------------------
*/

const listByVendor = async (
  {
    vendorId,
    vehicleTypeId = null,
    status = null,
    availabilityStatus = null,
    onlyAssignable = false,
    search = null,
    limit = 20,
    offset = 0
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const conditions = [
    "vh.vendor_id = ?",
    "vh.deleted_at IS NULL"
  ];

  const values = [
    vendorId
  ];

  if (vehicleTypeId) {
    conditions.push(
      "vh.vehicle_type_id = ?"
    );

    values.push(
      vehicleTypeId
    );
  }

  if (status) {
    conditions.push(
      "vh.status = ?"
    );

    values.push(
      status
    );
  }

  if (availabilityStatus) {
    conditions.push(
      "vh.availability_status = ?"
    );

    values.push(
      availabilityStatus
    );
  }

  if (onlyAssignable) {
    conditions.push(
      "vh.status = 'approved'"
    );

    conditions.push(
      "vh.availability_status = 'available'"
    );

    conditions.push(
      "vh.ac_status = 'available'"
    );
  }

  if (search) {
    conditions.push(`
      (
        vh.make LIKE ?
        OR vh.model LIKE ?
        OR vh.registration_number LIKE ?
        OR vh.owner_name LIKE ?
        OR vt.vehicle_name LIKE ?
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
          vh.*,

          vt.vehicle_name
            AS vehicle_type_name

        FROM vehicles vh

        INNER JOIN vehicle_types vt
          ON vt.id =
            vh.vehicle_type_id

        WHERE
          ${conditions.join(
            "\n AND "
          )}

        ORDER BY
          vh.id DESC

        LIMIT ?
        OFFSET ?
      `,
      values
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Count Vendor Vehicles
|--------------------------------------------------------------------------
*/

const countByVendor = async (
  {
    vendorId,
    vehicleTypeId = null,
    status = null,
    availabilityStatus = null,
    onlyAssignable = false,
    search = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const conditions = [
    "vh.vendor_id = ?",
    "vh.deleted_at IS NULL"
  ];

  const values = [
    vendorId
  ];

  if (vehicleTypeId) {
    conditions.push(
      "vh.vehicle_type_id = ?"
    );

    values.push(
      vehicleTypeId
    );
  }

  if (status) {
    conditions.push(
      "vh.status = ?"
    );

    values.push(
      status
    );
  }

  if (availabilityStatus) {
    conditions.push(
      "vh.availability_status = ?"
    );

    values.push(
      availabilityStatus
    );
  }

  if (onlyAssignable) {
    conditions.push(
      "vh.status = 'approved'"
    );

    conditions.push(
      "vh.availability_status = 'available'"
    );

    conditions.push(
      "vh.ac_status = 'available'"
    );
  }

  if (search) {
    conditions.push(`
      (
        vh.make LIKE ?
        OR vh.model LIKE ?
        OR vh.registration_number LIKE ?
        OR vh.owner_name LIKE ?
        OR vt.vehicle_name LIKE ?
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

        FROM vehicles vh

        INNER JOIN vehicle_types vt
          ON vt.id =
            vh.vehicle_type_id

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
| Soft Delete Vehicle
|--------------------------------------------------------------------------
*/

const softDelete = async (
  vehicleId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vehicles
        SET
          status = 'inactive',
          availability_status =
            'inactive',
          deleted_at = NOW(),
          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [vehicleId]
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

  findByRegistrationNumber,

  findVendorVehicleById,
  findVendorVehicleForUpdate,

  findAvailableForAssignment,
  findAvailableForAssignmentForUpdate,

  registrationNumberExists,

  findByVendorId,
  findAvailableByVendorId,

  getCurrentAssignment,
  hasActiveBooking,

  findByVehicleTypeId,
  countVendorVehiclesByAvailability,

  update,
  updateStatus,
  updateAvailabilityStatus,

  markAvailable,
  markBusy,
  markInactive,

  block,
  unblock,

  updateAcStatus,
  markAcAvailable,
  markAcNotAvailable,
  markAcNotWorking,

  updateFrontImage,
  updateBackImage,
  updateImages,

  list,
  count,

  listByVendor,
  countByVendor,

  softDelete
};