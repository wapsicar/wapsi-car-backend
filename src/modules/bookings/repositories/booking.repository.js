const database = require(
  "../../../config/database"
);

/*
|--------------------------------------------------------------------------
| Database Executor
|--------------------------------------------------------------------------
| Transaction connection di gayi ho to query us connection par chalegi.
| Warna default MySQL pool use hoga.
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
| Create Booking
|--------------------------------------------------------------------------
*/

const create = async (
  {
    bookingNumber,
    userId,
    serviceId,
    serviceType,
    vehicleTypeId,

    fromCityId = null,
    toCityId = null,

    airportId = null,
    airportTripType = null,

    pickupAddress,
    pickupLatitude,
    pickupLongitude,

    dropAddress = null,
    dropLatitude = null,
    dropLongitude = null,

    rentalHours = null,
    packageType = null,

    passengers = 1,
    luggage = 0,
    flightNumber = null,

    userOfferedFare,
    expiresAt,
    notes = null,

    status = "searching_vendor"
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        INSERT INTO bookings (
          booking_number,
          user_id,
          service_id,
          service_type,
          vehicle_type_id,

          from_city_id,
          to_city_id,

          airport_id,
          airport_trip_type,

          pickup_address,
          pickup_latitude,
          pickup_longitude,

          drop_address,
          drop_latitude,
          drop_longitude,

          rental_hours,
          package_type,

          passengers,
          luggage,
          flight_number,

          user_offered_fare,
          final_fare,

          vendor_id,
          driver_id,
          vehicle_id,

          commission_type,
          commission_percentage,
          commission_amount,

          status,
          expires_at,
          notes,

          created_at,
          updated_at
        )
        VALUES (
          ?, ?, ?, ?, ?,
          ?, ?,
          ?, ?,
          ?, ?, ?,
          ?, ?, ?,
          ?, ?,
          ?, ?, ?,
          ?, NULL,
          NULL, NULL, NULL,
          NULL, NULL, NULL,
          ?, ?, ?,
          NOW(), NOW()
        )
      `,
      [
        bookingNumber,
        userId,
        serviceId,
        serviceType,
        vehicleTypeId,

        fromCityId,
        toCityId,

        airportId,
        airportTripType,

        pickupAddress,
        pickupLatitude,
        pickupLongitude,

        dropAddress,
        dropLatitude,
        dropLongitude,

        rentalHours,
        packageType,

        passengers,
        luggage,
        flightNumber,

        userOfferedFare,

        status,
        expiresAt,
        notes
      ]
    );

  return findById(
    result.insertId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Find Booking by ID
|--------------------------------------------------------------------------
*/

const findById = async (
  bookingId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          b.*
        FROM bookings b
        WHERE b.id = ?
          AND b.deleted_at IS NULL
        LIMIT 1
      `,
      [bookingId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Booking by ID for Update
|--------------------------------------------------------------------------
| Transaction ke andar row-level lock ke liye.
*/

const findByIdForUpdate = async (
  bookingId,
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
          b.*
        FROM bookings b
        WHERE b.id = ?
          AND b.deleted_at IS NULL
        LIMIT 1
        FOR UPDATE
      `,
      [bookingId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Booking by Number
|--------------------------------------------------------------------------
*/

const findByBookingNumber = async (
  bookingNumber,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          b.*
        FROM bookings b
        WHERE b.booking_number = ?
          AND b.deleted_at IS NULL
        LIMIT 1
      `,
      [bookingNumber]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Booking Number Exists
|--------------------------------------------------------------------------
*/

const bookingNumberExists = async (
  bookingNumber,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          id
        FROM bookings
        WHERE booking_number = ?
        LIMIT 1
      `,
      [bookingNumber]
    );

  return rows.length > 0;
};

/*
|--------------------------------------------------------------------------
| Get Complete Booking Detail
|--------------------------------------------------------------------------
*/

const getDetailsById = async (
  bookingId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          b.*,

          u.full_name
            AS user_name,
          u.mobile
            AS user_mobile,
          u.email
            AS user_email,
          u.profile_image_url
            AS user_profile_image_url,

          s.service_key,
          s.service_name,

          vt.vehicle_name
            AS vehicle_type_name,
          vt.seating_capacity
            AS vehicle_seating_capacity,

          fc.city_name
            AS from_city_name,
          fc.province_name
            AS from_province_name,

          tc.city_name
            AS to_city_name,
          tc.province_name
            AS to_province_name,

          ap.airport_name,
          ap.airport_code,

          v.vendor_name,
          v.owner_name
            AS vendor_owner_name,
          v.mobile
            AS vendor_mobile,
          v.email
            AS vendor_email,
          v.logo_url
            AS vendor_logo_url,

          d.full_name
            AS driver_name,
          d.mobile
            AS driver_mobile,
          d.profile_image_url
            AS driver_profile_image_url,

          vh.make
            AS vehicle_make,
          vh.model
            AS vehicle_model,
          vh.model_year
            AS vehicle_model_year,
          vh.registration_number,
          vh.color
            AS vehicle_color,
          vh.seating_capacity
            AS vehicle_seating_capacity,
          vh.ac_status
            AS vehicle_ac_status

        FROM bookings b

        INNER JOIN users u
          ON u.id = b.user_id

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

        LEFT JOIN vendors v
          ON v.id = b.vendor_id

        LEFT JOIN drivers d
          ON d.id = b.driver_id

        LEFT JOIN vehicles vh
          ON vh.id = b.vehicle_id

        WHERE b.id = ?
          AND b.deleted_at IS NULL

        LIMIT 1
      `,
      [bookingId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get User-Owned Booking
|--------------------------------------------------------------------------
*/

const findUserBookingById = async (
  {
    bookingId,
    userId
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          b.*
        FROM bookings b
        WHERE b.id = ?
          AND b.user_id = ?
          AND b.deleted_at IS NULL
        LIMIT 1
      `,
      [
        bookingId,
        userId
      ]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Vendor-Owned Booking
|--------------------------------------------------------------------------
*/

const findVendorBookingById = async (
  {
    bookingId,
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
          b.*
        FROM bookings b
        WHERE b.id = ?
          AND b.vendor_id = ?
          AND b.deleted_at IS NULL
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
| Get Driver-Owned Booking
|--------------------------------------------------------------------------
*/

const findDriverBookingById = async (
  {
    bookingId,
    driverId
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          b.*
        FROM bookings b
        WHERE b.id = ?
          AND b.driver_id = ?
          AND b.deleted_at IS NULL
        LIMIT 1
      `,
      [
        bookingId,
        driverId
      ]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Atomic Vendor Acceptance
|--------------------------------------------------------------------------
| affectedRows = 1:
| Vendor booking jeet gaya.
|
| affectedRows = 0:
| Booking expired, cancelled ya kisi aur vendor ne accept kar li.
*/

const acceptVendorAtomically = async (
  {
    bookingId,
    vendorId,
    finalFare
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE bookings
        SET
          vendor_id = ?,
          final_fare = ?,
          status = 'vendor_accepted',
          accepted_at = NOW(),
          updated_at = NOW()
        WHERE id = ?
          AND vendor_id IS NULL
          AND status = 'searching_vendor'
          AND expires_at > NOW()
          AND deleted_at IS NULL
      `,
      [
        vendorId,
        finalFare,
        bookingId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Accept Vendor Counter Offer Atomically
|--------------------------------------------------------------------------
*/

const acceptCounterOfferAtomically =
  async (
    {
      bookingId,
      vendorId,
      finalFare
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [result] =
      await executor.execute(
        `
          UPDATE bookings
          SET
            vendor_id = ?,
            final_fare = ?,
            status = 'vendor_accepted',
            accepted_at = NOW(),
            updated_at = NOW()
          WHERE id = ?
            AND vendor_id IS NULL
            AND status IN (
              'searching_vendor',
              'counter_offer_pending'
            )
            AND expires_at > NOW()
            AND deleted_at IS NULL
        `,
        [
          vendorId,
          finalFare,
          bookingId
        ]
      );

    return result;
  };

/*
|--------------------------------------------------------------------------
| Move Booking to Counter Offer Pending
|--------------------------------------------------------------------------
*/

const markCounterOfferPending =
  async (
    bookingId,
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [result] =
      await executor.execute(
        `
          UPDATE bookings
          SET
            status =
              'counter_offer_pending',
            updated_at = NOW()
          WHERE id = ?
            AND status =
              'searching_vendor'
            AND vendor_id IS NULL
            AND expires_at > NOW()
            AND deleted_at IS NULL
        `,
        [bookingId]
      );

    return result;
  };

/*
|--------------------------------------------------------------------------
| Restore Searching Vendor Status
|--------------------------------------------------------------------------
| Counter offers reject/expire hone ke baad booking dobara vendors ke liye
| available reh sakti hai.
*/

const restoreSearchingVendorStatus =
  async (
    bookingId,
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [result] =
      await executor.execute(
        `
          UPDATE bookings
          SET
            status =
              'searching_vendor',
            updated_at = NOW()
          WHERE id = ?
            AND status =
              'counter_offer_pending'
            AND vendor_id IS NULL
            AND expires_at > NOW()
            AND deleted_at IS NULL
        `,
        [bookingId]
      );

    return result;
  };

/*
|--------------------------------------------------------------------------
| Set Waiting for Driver
|--------------------------------------------------------------------------
*/

const markWaitingForDriver =
  async (
    {
      bookingId,
      vendorId
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [result] =
      await executor.execute(
        `
          UPDATE bookings
          SET
            status =
              'waiting_for_driver',
            updated_at = NOW()
          WHERE id = ?
            AND vendor_id = ?
            AND status =
              'vendor_accepted'
            AND driver_id IS NULL
            AND vehicle_id IS NULL
            AND deleted_at IS NULL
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
| Confirm Driver and Vehicle Assignment
|--------------------------------------------------------------------------
| Wallet deduction aur booking_assignments insert transaction ke andar
| complete hone ke baad ye method call hoga.
*/

const confirmAssignment = async (
  {
    bookingId,
    vendorId,
    driverId,
    vehicleId,

    commissionType,
    commissionPercentage = null,
    commissionAmount
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE bookings
        SET
          driver_id = ?,
          vehicle_id = ?,

          commission_type = ?,
          commission_percentage = ?,
          commission_amount = ?,

          status = 'confirmed',
          confirmed_at = NOW(),
          updated_at = NOW()

        WHERE id = ?
          AND vendor_id = ?
          AND driver_id IS NULL
          AND vehicle_id IS NULL
          AND status IN (
            'vendor_accepted',
            'waiting_for_driver'
          )
          AND deleted_at IS NULL
      `,
      [
        driverId,
        vehicleId,

        commissionType,
        commissionPercentage,
        commissionAmount,

        bookingId,
        vendorId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Booking Status
|--------------------------------------------------------------------------
*/

const updateStatus = async (
  {
    bookingId,
    currentStatuses = [],
    newStatus,
    timestampColumn = null,
    cancellationReason = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const allowedTimestampColumns =
    new Set([
      "accepted_at",
      "confirmed_at",
      "driver_on_the_way_at",
      "driver_arrived_at",
      "started_at",
      "completed_at",
      "cancelled_at"
    ]);

  let sql = `
    UPDATE bookings
    SET
      status = ?,
      cancellation_reason = ?,
      updated_at = NOW()
  `;

  if (
    timestampColumn &&
    allowedTimestampColumns.has(
      timestampColumn
    )
  ) {
    sql += `,
      ${timestampColumn} = NOW()
    `;
  }

  sql += `
    WHERE id = ?
      AND deleted_at IS NULL
  `;

  const values = [
    newStatus,
    cancellationReason,
    bookingId
  ];

  if (
    Array.isArray(currentStatuses) &&
    currentStatuses.length > 0
  ) {
    const placeholders =
      currentStatuses
        .map(() => "?")
        .join(", ");

    sql += `
      AND status IN (
        ${placeholders}
      )
    `;

    values.push(
      ...currentStatuses
    );
  }

  const [result] =
    await executor.execute(
      sql,
      values
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Driver On the Way
|--------------------------------------------------------------------------
*/

const markDriverOnTheWay =
  async (
    bookingId,
    connection = null
  ) => {
    return updateStatus(
      {
        bookingId,
        currentStatuses: [
          "confirmed"
        ],
        newStatus:
          "driver_on_the_way",
        timestampColumn:
          "driver_on_the_way_at"
      },
      connection
    );
  };

/*
|--------------------------------------------------------------------------
| Driver Arrived
|--------------------------------------------------------------------------
*/

const markDriverArrived =
  async (
    bookingId,
    connection = null
  ) => {
    return updateStatus(
      {
        bookingId,
        currentStatuses: [
          "driver_on_the_way"
        ],
        newStatus:
          "driver_arrived",
        timestampColumn:
          "driver_arrived_at"
      },
      connection
    );
  };

/*
|--------------------------------------------------------------------------
| Ride Started
|--------------------------------------------------------------------------
*/

const markRideStarted =
  async (
    bookingId,
    connection = null
  ) => {
    return updateStatus(
      {
        bookingId,
        currentStatuses: [
          "driver_arrived"
        ],
        newStatus:
          "ride_started",
        timestampColumn:
          "started_at"
      },
      connection
    );
  };

/*
|--------------------------------------------------------------------------
| Ride Completed
|--------------------------------------------------------------------------
*/

const markRideCompleted =
  async (
    bookingId,
    connection = null
  ) => {
    return updateStatus(
      {
        bookingId,
        currentStatuses: [
          "ride_started"
        ],
        newStatus:
          "ride_completed",
        timestampColumn:
          "completed_at"
      },
      connection
    );
  };

/*
|--------------------------------------------------------------------------
| Cancel Booking
|--------------------------------------------------------------------------
*/

const cancel = async (
  {
    bookingId,
    cancelledStatus,
    cancellationReason,
    allowedCurrentStatuses = []
  },
  connection = null
) => {
  return updateStatus(
    {
      bookingId,
      currentStatuses:
        allowedCurrentStatuses,
      newStatus:
        cancelledStatus,
      timestampColumn:
        "cancelled_at",
      cancellationReason
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Expire Booking
|--------------------------------------------------------------------------
*/

const expire = async (
  bookingId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE bookings
        SET
          status = 'expired',
          updated_at = NOW()
        WHERE id = ?
          AND vendor_id IS NULL
          AND status IN (
            'searching_vendor',
            'counter_offer_pending'
          )
          AND expires_at <= NOW()
          AND deleted_at IS NULL
      `,
      [bookingId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Booking Expiry
|--------------------------------------------------------------------------
*/

const updateExpiry = async (
  {
    bookingId,
    expiresAt
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE bookings
        SET
          expires_at = ?,
          updated_at = NOW()
        WHERE id = ?
          AND vendor_id IS NULL
          AND status IN (
            'searching_vendor',
            'counter_offer_pending'
          )
          AND deleted_at IS NULL
      `,
      [
        expiresAt,
        bookingId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Soft Delete Booking
|--------------------------------------------------------------------------
| Sirf admin-controlled exceptional operation mein use hoga.
*/

const softDelete = async (
  bookingId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE bookings
        SET
          deleted_at = NOW(),
          updated_at = NOW()
        WHERE id = ?
          AND deleted_at IS NULL
      `,
      [bookingId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Count User Active Bookings
|--------------------------------------------------------------------------
*/

const countUserActiveBookings =
  async (
    userId,
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [rows] =
      await executor.execute(
        `
          SELECT
            COUNT(*) AS total
          FROM bookings
          WHERE user_id = ?
            AND status IN (
              'searching_vendor',
              'counter_offer_pending',
              'vendor_accepted',
              'waiting_for_driver',
              'confirmed',
              'driver_on_the_way',
              'driver_arrived',
              'ride_started'
            )
            AND deleted_at IS NULL
        `,
        [userId]
      );

    return Number(
      rows[0]?.total || 0
    );
  };

/*
|--------------------------------------------------------------------------
| Count Vendor Active Bookings
|--------------------------------------------------------------------------
*/

const countVendorActiveBookings =
  async (
    vendorId,
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [rows] =
      await executor.execute(
        `
          SELECT
            COUNT(*) AS total
          FROM bookings
          WHERE vendor_id = ?
            AND status IN (
              'vendor_accepted',
              'waiting_for_driver',
              'confirmed',
              'driver_on_the_way',
              'driver_arrived',
              'ride_started'
            )
            AND deleted_at IS NULL
        `,
        [vendorId]
      );

    return Number(
      rows[0]?.total || 0
    );
  };

/*
|--------------------------------------------------------------------------
| Count Driver Active Bookings
|--------------------------------------------------------------------------
*/

const countDriverActiveBookings =
  async (
    driverId,
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [rows] =
      await executor.execute(
        `
          SELECT
            COUNT(*) AS total
          FROM bookings
          WHERE driver_id = ?
            AND status IN (
              'confirmed',
              'driver_on_the_way',
              'driver_arrived',
              'ride_started'
            )
            AND deleted_at IS NULL
        `,
        [driverId]
      );

    return Number(
      rows[0]?.total || 0
    );
  };

/*
|--------------------------------------------------------------------------
| Count Vehicle Active Bookings
|--------------------------------------------------------------------------
*/

const countVehicleActiveBookings =
  async (
    vehicleId,
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [rows] =
      await executor.execute(
        `
          SELECT
            COUNT(*) AS total
          FROM bookings
          WHERE vehicle_id = ?
            AND status IN (
              'confirmed',
              'driver_on_the_way',
              'driver_arrived',
              'ride_started'
            )
            AND deleted_at IS NULL
        `,
        [vehicleId]
      );

    return Number(
      rows[0]?.total || 0
    );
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
  findByBookingNumber,
  bookingNumberExists,
  getDetailsById,

  findUserBookingById,
  findVendorBookingById,
  findDriverBookingById,

  acceptVendorAtomically,
  acceptCounterOfferAtomically,

  markCounterOfferPending,
  restoreSearchingVendorStatus,
  markWaitingForDriver,

  confirmAssignment,

  updateStatus,
  markDriverOnTheWay,
  markDriverArrived,
  markRideStarted,
  markRideCompleted,

  cancel,
  expire,
  updateExpiry,
  softDelete,

  countUserActiveBookings,
  countVendorActiveBookings,
  countDriverActiveBookings,
  countVehicleActiveBookings
};