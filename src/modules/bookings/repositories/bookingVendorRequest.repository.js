const database = require("../../../config/database");

/*
|--------------------------------------------------------------------------
| Database Executor
|--------------------------------------------------------------------------
*/

const getExecutor = (connection = null) => {
  return connection || database.getPool();
};

/*
|--------------------------------------------------------------------------
| Create Single Vendor Request
|--------------------------------------------------------------------------
*/

const create = async (
  {
    bookingId,
    vendorId,
    userOfferedFare,
    responseStatus = "pending",
    notifiedAt = new Date()
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      INSERT INTO booking_vendor_requests (
        booking_id,
        vendor_id,
        user_offered_fare,
        vendor_counter_fare,
        response_status,
        temporary_reserved_until,
        notified_at,
        responded_at,
        created_at,
        updated_at
      )
      VALUES (
        ?,
        ?,
        ?,
        NULL,
        ?,
        NULL,
        ?,
        NULL,
        NOW(),
        NOW()
      )
    `,
    [
      bookingId,
      vendorId,
      userOfferedFare,
      responseStatus,
      notifiedAt
    ]
  );

  return findById(
    result.insertId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Create Multiple Vendor Requests
|--------------------------------------------------------------------------
| Booking broadcast ke waqt eligible vendors ke liye requests create hongi.
|--------------------------------------------------------------------------
*/

const createMany = async (
  {
    bookingId,
    vendorIds,
    userOfferedFare,
    responseStatus = "pending",
    notifiedAt = new Date()
  },
  connection = null
) => {
  if (
    !Array.isArray(vendorIds) ||
    vendorIds.length === 0
  ) {
    return {
      affectedRows: 0,
      insertedVendorIds: []
    };
  }

  const executor = getExecutor(connection);

  const normalizedVendorIds = [
    ...new Set(
      vendorIds
        .map((vendorId) => Number(vendorId))
        .filter(
          (vendorId) =>
            Number.isInteger(vendorId) &&
            vendorId > 0
        )
    )
  ];

  if (normalizedVendorIds.length === 0) {
    return {
      affectedRows: 0,
      insertedVendorIds: []
    };
  }

  const placeholders = normalizedVendorIds
    .map(
      () => `
        (
          ?,
          ?,
          ?,
          NULL,
          ?,
          NULL,
          ?,
          NULL,
          NOW(),
          NOW()
        )
      `
    )
    .join(",");

  const values = [];

  normalizedVendorIds.forEach((vendorId) => {
    values.push(
      bookingId,
      vendorId,
      userOfferedFare,
      responseStatus,
      notifiedAt
    );
  });

  const [result] = await executor.execute(
    `
      INSERT INTO booking_vendor_requests (
        booking_id,
        vendor_id,
        user_offered_fare,
        vendor_counter_fare,
        response_status,
        temporary_reserved_until,
        notified_at,
        responded_at,
        created_at,
        updated_at
      )
      VALUES ${placeholders}

      ON DUPLICATE KEY UPDATE
        user_offered_fare =
          VALUES(user_offered_fare),

        notified_at =
          VALUES(notified_at),

        updated_at =
          NOW()
    `,
    values
  );

  return {
    affectedRows: result.affectedRows,
    insertedVendorIds:
      normalizedVendorIds
  };
};

/*
|--------------------------------------------------------------------------
| Find Request by ID
|--------------------------------------------------------------------------
*/

const findById = async (
  requestId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        bvr.*
      FROM booking_vendor_requests bvr
      WHERE bvr.id = ?
      LIMIT 1
    `,
    [requestId]
  );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Request for Update
|--------------------------------------------------------------------------
*/

const findByIdForUpdate = async (
  requestId,
  connection
) => {
  if (!connection) {
    throw new Error(
      "Database transaction connection is required"
    );
  }

  const [rows] = await connection.execute(
    `
      SELECT
        bvr.*
      FROM booking_vendor_requests bvr
      WHERE bvr.id = ?
      LIMIT 1
      FOR UPDATE
    `,
    [requestId]
  );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Booking Vendor Request
|--------------------------------------------------------------------------
*/

const findByBookingAndVendor = async (
  {
    bookingId,
    vendorId
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        bvr.*
      FROM booking_vendor_requests bvr
      WHERE bvr.booking_id = ?
        AND bvr.vendor_id = ?
      LIMIT 1
    `,
    [
      bookingId,
      vendorId
    ]
  );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Booking Vendor Request for Update
|--------------------------------------------------------------------------
*/

const findByBookingAndVendorForUpdate =
  async (
    {
      bookingId,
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
            bvr.*
          FROM booking_vendor_requests bvr
          WHERE bvr.booking_id = ?
            AND bvr.vendor_id = ?
          LIMIT 1
          FOR UPDATE
        `,
        [
          bookingId,
          vendorId
        ]
      );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Get All Requests for Booking
|--------------------------------------------------------------------------
*/

const getByBookingId = async (
  bookingId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        bvr.*,

        v.vendor_name,
        v.owner_name,
        v.mobile AS vendor_mobile,
        v.email AS vendor_email,
        v.logo_url AS vendor_logo_url,
        v.status AS vendor_status

      FROM booking_vendor_requests bvr

      INNER JOIN vendors v
        ON v.id = bvr.vendor_id

      WHERE bvr.booking_id = ?

      ORDER BY
        bvr.created_at ASC,
        bvr.id ASC
    `,
    [bookingId]
  );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Get Vendor Pending Booking Requests
|--------------------------------------------------------------------------
*/

const getPendingForVendor = async (
  {
    vendorId,
    page = 1,
    limit = 20
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const normalizedPage = Math.max(
    Number(page) || 1,
    1
  );

  const normalizedLimit = Math.min(
    Math.max(
      Number(limit) || 20,
      1
    ),
    100
  );

  const offset =
    (normalizedPage - 1) *
    normalizedLimit;

  const [rows] = await executor.execute(
    `
      SELECT
        bvr.id AS vendor_request_id,
        bvr.booking_id,
        bvr.vendor_id,
        bvr.user_offered_fare,
        bvr.vendor_counter_fare,
        bvr.response_status,
        bvr.temporary_reserved_until,
        bvr.notified_at,
        bvr.responded_at,
        bvr.created_at AS request_created_at,

        b.booking_number,
        b.user_id,
        b.service_id,
        b.service_type,
        b.vehicle_type_id,
        b.from_city_id,
        b.to_city_id,
        b.airport_id,
        b.airport_trip_type,

        b.pickup_address,
        b.pickup_latitude,
        b.pickup_longitude,

        b.drop_address,
        b.drop_latitude,
        b.drop_longitude,

        b.rental_hours,
        b.package_type,
        b.passengers,
        b.luggage,
        b.flight_number,
        b.user_offered_fare AS booking_offered_fare,
        b.notes,
        b.status AS booking_status,
        b.expires_at,
        b.created_at AS booking_created_at,

        s.service_name,

        vt.vehicle_name
          AS vehicle_type_name,

        fc.city_name
          AS from_city_name,

        tc.city_name
          AS to_city_name,

        ap.airport_name,
        ap.airport_code

      FROM booking_vendor_requests bvr

      INNER JOIN bookings b
        ON b.id = bvr.booking_id

      INNER JOIN services s
        ON s.id = b.service_id

      INNER JOIN vehicle_types vt
        ON vt.id = b.vehicle_type_id

      LEFT JOIN cities fc
        ON fc.id = b.from_city_id

      LEFT JOIN cities tc
        ON tc.id = b.to_city_id

      LEFT JOIN airports ap
        ON ap.id = b.airport_id

      WHERE bvr.vendor_id = ?
        AND bvr.response_status = 'pending'
        AND b.status IN (
          'searching_vendor',
          'counter_offer_pending'
        )
        AND b.vendor_id IS NULL
        AND b.expires_at > NOW()
        AND b.deleted_at IS NULL

      ORDER BY
        b.created_at DESC,
        b.id DESC

      LIMIT ?
      OFFSET ?
    `,
    [
      vendorId,
      normalizedLimit,
      offset
    ]
  );

  const [countRows] =
    await executor.execute(
      `
        SELECT
          COUNT(*) AS total

        FROM booking_vendor_requests bvr

        INNER JOIN bookings b
          ON b.id = bvr.booking_id

        WHERE bvr.vendor_id = ?
          AND bvr.response_status = 'pending'
          AND b.status IN (
            'searching_vendor',
            'counter_offer_pending'
          )
          AND b.vendor_id IS NULL
          AND b.expires_at > NOW()
          AND b.deleted_at IS NULL
      `,
      [vendorId]
    );

  return {
    rows,
    pagination: {
      page: normalizedPage,
      limit: normalizedLimit,
      total: Number(
        countRows[0]?.total || 0
      ),
      totalPages: Math.ceil(
        Number(
          countRows[0]?.total || 0
        ) / normalizedLimit
      )
    }
  };
};

/*
|--------------------------------------------------------------------------
| Mark Request Accepted
|--------------------------------------------------------------------------
*/

const markAccepted = async (
  {
    bookingId,
    vendorId
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_vendor_requests
      SET
        response_status = 'accepted',
        vendor_counter_fare = NULL,
        temporary_reserved_until = NULL,
        responded_at = NOW(),
        updated_at = NOW()
      WHERE booking_id = ?
        AND vendor_id = ?
        AND response_status IN (
          'pending',
          'counter_offered'
        )
    `,
    [
      bookingId,
      vendorId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Mark Request Rejected
|--------------------------------------------------------------------------
*/

const markRejected = async (
  {
    bookingId,
    vendorId
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_vendor_requests
      SET
        response_status = 'rejected',
        temporary_reserved_until = NULL,
        responded_at = NOW(),
        updated_at = NOW()
      WHERE booking_id = ?
        AND vendor_id = ?
        AND response_status IN (
          'pending',
          'counter_offered'
        )
    `,
    [
      bookingId,
      vendorId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Mark Counter Offered
|--------------------------------------------------------------------------
*/

const markCounterOffered = async (
  {
    bookingId,
    vendorId,
    counterFare,
    temporaryReservedUntil = null
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_vendor_requests
      SET
        response_status =
          'counter_offered',

        vendor_counter_fare = ?,

        temporary_reserved_until = ?,

        responded_at = NOW(),

        updated_at = NOW()

      WHERE booking_id = ?
        AND vendor_id = ?
        AND response_status = 'pending'
    `,
    [
      counterFare,
      temporaryReservedUntil,
      bookingId,
      vendorId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Mark Counter Offer Accepted by User
|--------------------------------------------------------------------------
*/

const markUserAccepted = async (
  {
    bookingId,
    vendorId
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_vendor_requests
      SET
        response_status =
          'user_accepted',

        temporary_reserved_until =
          NULL,

        responded_at = NOW(),

        updated_at = NOW()

      WHERE booking_id = ?
        AND vendor_id = ?
        AND response_status =
          'counter_offered'
    `,
    [
      bookingId,
      vendorId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Mark Counter Offer Rejected by User
|--------------------------------------------------------------------------
*/

const markUserRejected = async (
  {
    bookingId,
    vendorId
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_vendor_requests
      SET
        response_status =
          'user_rejected',

        temporary_reserved_until =
          NULL,

        responded_at = NOW(),

        updated_at = NOW()

      WHERE booking_id = ?
        AND vendor_id = ?
        AND response_status =
          'counter_offered'
    `,
    [
      bookingId,
      vendorId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Mark Other Vendors Lost
|--------------------------------------------------------------------------
*/

const markOthersLost = async (
  {
    bookingId,
    acceptedVendorId
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_vendor_requests
      SET
        response_status =
          'lost_to_other_vendor',

        temporary_reserved_until =
          NULL,

        responded_at =
          COALESCE(
            responded_at,
            NOW()
          ),

        updated_at = NOW()

      WHERE booking_id = ?
        AND vendor_id <> ?
        AND response_status IN (
          'pending',
          'counter_offered'
        )
    `,
    [
      bookingId,
      acceptedVendorId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Expire Request
|--------------------------------------------------------------------------
*/

const markExpired = async (
  {
    bookingId,
    vendorId
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_vendor_requests
      SET
        response_status = 'expired',
        temporary_reserved_until = NULL,
        updated_at = NOW()
      WHERE booking_id = ?
        AND vendor_id = ?
        AND response_status IN (
          'pending',
          'counter_offered'
        )
    `,
    [
      bookingId,
      vendorId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Expire All Requests for Booking
|--------------------------------------------------------------------------
*/

const expireAllForBooking = async (
  bookingId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_vendor_requests
      SET
        response_status = 'expired',
        temporary_reserved_until = NULL,
        updated_at = NOW()
      WHERE booking_id = ?
        AND response_status IN (
          'pending',
          'counter_offered'
        )
    `,
    [bookingId]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Count Pending Requests for Booking
|--------------------------------------------------------------------------
*/

const countPendingForBooking = async (
  bookingId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        COUNT(*) AS total
      FROM booking_vendor_requests
      WHERE booking_id = ?
        AND response_status = 'pending'
    `,
    [bookingId]
  );

  return Number(
    rows[0]?.total || 0
  );
};

/*
|--------------------------------------------------------------------------
| Count Active Counter Offers for Booking
|--------------------------------------------------------------------------
*/

const countCounterOffersForBooking =
  async (
    bookingId,
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [rows] =
      await executor.execute(
        `
          SELECT
            COUNT(*) AS total
          FROM booking_vendor_requests
          WHERE booking_id = ?
            AND response_status =
              'counter_offered'
            AND (
              temporary_reserved_until
                IS NULL

              OR temporary_reserved_until
                > NOW()
            )
        `,
        [bookingId]
      );

    return Number(
      rows[0]?.total || 0
    );
  };

/*
|--------------------------------------------------------------------------
| Get Vendor IDs for Booking
|--------------------------------------------------------------------------
*/

const getVendorIdsByBookingId = async (
  bookingId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        vendor_id
      FROM booking_vendor_requests
      WHERE booking_id = ?
      ORDER BY id ASC
    `,
    [bookingId]
  );

  return rows.map(
    (row) => Number(row.vendor_id)
  );
};

/*
|--------------------------------------------------------------------------
| Check Vendor Has Booking Request
|--------------------------------------------------------------------------
*/

const vendorRequestExists = async (
  {
    bookingId,
    vendorId
  },
  connection = null
) => {
  const request =
    await findByBookingAndVendor(
      {
        bookingId,
        vendorId
      },
      connection
    );

  return Boolean(request);
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  create,
  createMany,

  findById,
  findByIdForUpdate,

  findByBookingAndVendor,
  findByBookingAndVendorForUpdate,

  getByBookingId,
  getPendingForVendor,

  markAccepted,
  markRejected,
  markCounterOffered,
  markUserAccepted,
  markUserRejected,
  markOthersLost,

  markExpired,
  expireAllForBooking,

  countPendingForBooking,
  countCounterOffersForBooking,

  getVendorIdsByBookingId,
  vendorRequestExists
};