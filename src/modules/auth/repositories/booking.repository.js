const database = require("../../../config/database");

/*
|--------------------------------------------------------------------------
| Database Executor
|--------------------------------------------------------------------------
| Transaction connection provide ho to usi connection par query chalegi.
| Warna default connection pool use hoga.
*/

const getExecutor = (connection = null) => {
  return connection || database.getPool();
};

/*
|--------------------------------------------------------------------------
| Create Booking
|--------------------------------------------------------------------------
*/

const createBooking = async (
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
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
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
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
        ?, NULL, NULL, NULL, NULL, NULL,
        NULL, NULL, ?, ?, ?, NOW(), NOW()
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

  return findById(result.insertId, connection);
};

/*
|--------------------------------------------------------------------------
| Find Booking by ID
|--------------------------------------------------------------------------
*/

const findById = async (
  bookingId,
  connection = null,
  lockForUpdate = false
) => {
  const executor = getExecutor(connection);

  const lockClause =
    connection && lockForUpdate
      ? "FOR UPDATE"
      : "";

  const [rows] = await executor.execute(
    `
      SELECT
        b.*,

        u.full_name AS user_name,
        u.mobile AS user_mobile,
        u.email AS user_email,

        s.service_key,
        s.service_name,

        vt.vehicle_name AS vehicle_type_name,
        vt.seating_capacity AS vehicle_seating_capacity,

        fc.city_name AS from_city_name,
        tc.city_name AS to_city_name,

        a.airport_name,
        a.airport_code,

        v.vendor_name,
        v.mobile AS vendor_mobile,
        v.email AS vendor_email,

        d.full_name AS driver_name,
        d.mobile AS driver_mobile,
        d.profile_image_url AS driver_profile_image_url,

        vh.make AS vehicle_make,
        vh.model AS vehicle_model,
        vh.model_year AS vehicle_model_year,
        vh.registration_number,
        vh.color AS vehicle_color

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

      LEFT JOIN airports a
        ON a.id = b.airport_id

      LEFT JOIN vendors v
        ON v.id = b.vendor_id

      LEFT JOIN drivers d
        ON d.id = b.driver_id

      LEFT JOIN vehicles vh
        ON vh.id = b.vehicle_id

      WHERE b.id = ?
        AND b.deleted_at IS NULL

      LIMIT 1
      ${lockClause}
    `,
    [bookingId]
  );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Booking by Booking Number
|--------------------------------------------------------------------------
*/

const findByBookingNumber = async (
  bookingNumber,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT *
      FROM bookings
      WHERE booking_number = ?
        AND deleted_at IS NULL
      LIMIT 1
    `,
    [bookingNumber]
  );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Check Booking Number
|--------------------------------------------------------------------------
*/

const bookingNumberExists = async (
  bookingNumber,
  connection = null
) => {
  const booking = await findByBookingNumber(
    bookingNumber,
    connection
  );

  return Boolean(booking);
};

/*
|--------------------------------------------------------------------------
| Find Eligible Vendors
|--------------------------------------------------------------------------
| Vendor eligibility:
| - vendor active
| - service enabled
| - pickup city enabled
| - selected vehicle type enabled
| - wallet active
| - approved available driver exists
| - approved available vehicle exists
*/

const findEligibleVendors = async (
  {
    serviceId,
    cityId,
    vehicleTypeId
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        v.id AS vendor_id,
        v.vendor_name,
        v.owner_name,
        v.mobile,
        v.email,
        v.city_id,
        v.commission_percentage,
        v.minimum_wallet_balance,
        vw.balance AS wallet_balance,

        COUNT(DISTINCT d.id)
          AS available_driver_count,

        COUNT(DISTINCT vh.id)
          AS available_vehicle_count

      FROM vendors v

      INNER JOIN vendor_services vs
        ON vs.vendor_id = v.id
       AND vs.service_id = ?
       AND vs.status = 'active'

      INNER JOIN vendor_service_cities vsc
        ON vsc.vendor_id = v.id
       AND vsc.city_id = ?
       AND vsc.status = 'active'

      INNER JOIN vendor_vehicle_types vvt
        ON vvt.vendor_id = v.id
       AND vvt.vehicle_type_id = ?
       AND vvt.status = 'active'

      INNER JOIN vendor_wallets vw
        ON vw.vendor_id = v.id
       AND vw.status = 'active'

      INNER JOIN drivers d
        ON d.vendor_id = v.id
       AND d.status = 'approved'
       AND d.availability_status = 'available'
       AND d.deleted_at IS NULL

      INNER JOIN vehicles vh
        ON vh.vendor_id = v.id
       AND vh.vehicle_type_id = ?
       AND vh.status = 'approved'
       AND vh.availability_status = 'available'
       AND vh.deleted_at IS NULL

      WHERE v.status = 'active'
        AND v.deleted_at IS NULL
        AND vw.balance >= v.minimum_wallet_balance

      GROUP BY
        v.id,
        v.vendor_name,
        v.owner_name,
        v.mobile,
        v.email,
        v.city_id,
        v.commission_percentage,
        v.minimum_wallet_balance,
        vw.balance

      ORDER BY
        vw.balance DESC,
        v.id ASC
    `,
    [
      serviceId,
      cityId,
      vehicleTypeId,
      vehicleTypeId
    ]
  );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Create Vendor Requests
|--------------------------------------------------------------------------
*/

const createVendorRequests = async (
  {
    bookingId,
    vendorIds,
    userOfferedFare
  },
  connection = null
) => {
  if (
    !Array.isArray(vendorIds) ||
    vendorIds.length === 0
  ) {
    return {
      affectedRows: 0
    };
  }

  const executor = getExecutor(connection);

  const placeholders = vendorIds
    .map(() => "(?, ?, ?, 'pending', NOW(), NOW())")
    .join(", ");

  const values = [];

  vendorIds.forEach((vendorId) => {
    values.push(
      bookingId,
      vendorId,
      userOfferedFare
    );
  });

  const [result] = await executor.execute(
    `
      INSERT INTO booking_vendor_requests (
        booking_id,
        vendor_id,
        user_offered_fare,
        response_status,
        notified_at,
        created_at
      )
      VALUES ${placeholders}
      ON DUPLICATE KEY UPDATE
        notified_at = VALUES(notified_at),
        updated_at = NOW()
    `,
    values
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Find Vendor Request
|--------------------------------------------------------------------------
*/

const findVendorRequest = async (
  {
    bookingId,
    vendorId
  },
  connection = null,
  lockForUpdate = false
) => {
  const executor = getExecutor(connection);

  const lockClause =
    connection && lockForUpdate
      ? "FOR UPDATE"
      : "";

  const [rows] = await executor.execute(
    `
      SELECT *
      FROM booking_vendor_requests
      WHERE booking_id = ?
        AND vendor_id = ?
      LIMIT 1
      ${lockClause}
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
| Get Booking Vendor Requests
|--------------------------------------------------------------------------
*/

const getBookingVendorRequests = async (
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
        v.email AS vendor_email
      FROM booking_vendor_requests bvr
      INNER JOIN vendors v
        ON v.id = bvr.vendor_id
      WHERE bvr.booking_id = ?
      ORDER BY bvr.created_at ASC
    `,
    [bookingId]
  );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Get Pending Requests for Vendor
|--------------------------------------------------------------------------
*/

const getPendingVendorRequests = async (
  {
    vendorId,
    page = 1,
    limit = 20
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const offset = (page - 1) * limit;

  const [rows] = await executor.execute(
    `
      SELECT
        bvr.id AS vendor_request_id,
        bvr.response_status,
        bvr.user_offered_fare,
        bvr.vendor_counter_fare,
        bvr.notified_at,
        bvr.responded_at,

        b.id AS booking_id,
        b.booking_number,
        b.service_type,
        b.pickup_address,
        b.drop_address,
        b.pickup_latitude,
        b.pickup_longitude,
        b.drop_latitude,
        b.drop_longitude,
        b.passengers,
        b.luggage,
        b.rental_hours,
        b.package_type,
        b.flight_number,
        b.expires_at,
        b.notes,
        b.created_at,

        s.service_name,
        vt.vehicle_name AS vehicle_type_name,
        fc.city_name AS from_city_name,
        tc.city_name AS to_city_name,
        a.airport_name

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

      LEFT JOIN airports a
        ON a.id = b.airport_id

      WHERE bvr.vendor_id = ?
        AND bvr.response_status = 'pending'
        AND b.status = 'searching_vendor'
        AND b.expires_at > NOW()
        AND b.deleted_at IS NULL

      ORDER BY b.created_at DESC

      LIMIT ?
      OFFSET ?
    `,
    [
      vendorId,
      Number(limit),
      Number(offset)
    ]
  );

  const [countRows] = await executor.execute(
    `
      SELECT COUNT(*) AS total
      FROM booking_vendor_requests bvr
      INNER JOIN bookings b
        ON b.id = bvr.booking_id
      WHERE bvr.vendor_id = ?
        AND bvr.response_status = 'pending'
        AND b.status = 'searching_vendor'
        AND b.expires_at > NOW()
        AND b.deleted_at IS NULL
    `,
    [vendorId]
  );

  return {
    rows,
    total: Number(countRows[0]?.total || 0)
  };
};

/*
|--------------------------------------------------------------------------
| Update Vendor Request Status
|--------------------------------------------------------------------------
*/

const updateVendorRequestStatus = async (
  {
    bookingId,
    vendorId,
    responseStatus,
    vendorCounterFare = null,
    temporaryReservedUntil = null
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_vendor_requests
      SET
        response_status = ?,
        vendor_counter_fare = ?,
        temporary_reserved_until = ?,
        responded_at = NOW(),
        updated_at = NOW()
      WHERE booking_id = ?
        AND vendor_id = ?
    `,
    [
      responseStatus,
      vendorCounterFare,
      temporaryReservedUntil,
      bookingId,
      vendorId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Atomic Vendor Acceptance
|--------------------------------------------------------------------------
| affectedRows = 1 means vendor successfully won booking.
| affectedRows = 0 means another vendor already accepted or booking expired.
*/

const lockBookingForVendorAcceptance = async (
  {
    bookingId,
    vendorId,
    finalFare
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE bookings
      SET
        vendor_id = ?,
        final_fare = ?,
        status = 'vendor_accepted',
        accepted_at = NOW(),
        updated_at = NOW()
      WHERE id = ?
        AND status = 'searching_vendor'
        AND vendor_id IS NULL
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
| Mark Winning Vendor Request Accepted
|--------------------------------------------------------------------------
*/

const markVendorRequestAccepted = async (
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
        responded_at = NOW(),
        updated_at = NOW()
      WHERE booking_id = ?
        AND vendor_id = ?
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
| Mark Other Vendor Requests Lost
|--------------------------------------------------------------------------
*/

const markOtherVendorRequestsLost = async (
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
        response_status = 'lost_to_other_vendor',
        responded_at = COALESCE(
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
| Create Counter Offer
|--------------------------------------------------------------------------
*/

const createCounterOffer = async (
  {
    bookingId,
    vendorId,
    userId,
    offeredBy = "vendor",
    amount,
    expiresAt
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      INSERT INTO booking_counter_offers (
        booking_id,
        vendor_id,
        user_id,
        offered_by,
        amount,
        status,
        expires_at,
        created_at,
        updated_at
      )
      VALUES (
        ?, ?, ?, ?, ?, 'pending', ?, NOW(), NOW()
      )
    `,
    [
      bookingId,
      vendorId,
      userId,
      offeredBy,
      amount,
      expiresAt
    ]
  );

  return findCounterOfferById(
    result.insertId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Find Counter Offer
|--------------------------------------------------------------------------
*/

const findCounterOfferById = async (
  counterOfferId,
  connection = null,
  lockForUpdate = false
) => {
  const executor = getExecutor(connection);

  const lockClause =
    connection && lockForUpdate
      ? "FOR UPDATE"
      : "";

  const [rows] = await executor.execute(
    `
      SELECT *
      FROM booking_counter_offers
      WHERE id = ?
      LIMIT 1
      ${lockClause}
    `,
    [counterOfferId]
  );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Pending Counter Offers
|--------------------------------------------------------------------------
*/

const getPendingCounterOffers = async (
  {
    bookingId,
    userId
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        bco.*,
        v.vendor_name,
        v.mobile AS vendor_mobile
      FROM booking_counter_offers bco
      INNER JOIN vendors v
        ON v.id = bco.vendor_id
      WHERE bco.booking_id = ?
        AND bco.user_id = ?
        AND bco.status = 'pending'
        AND bco.expires_at > NOW()
      ORDER BY bco.created_at DESC
    `,
    [
      bookingId,
      userId
    ]
  );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Update Counter Offer Status
|--------------------------------------------------------------------------
*/

const updateCounterOfferStatus = async (
  {
    counterOfferId,
    status
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_counter_offers
      SET
        status = ?,
        responded_at = NOW(),
        updated_at = NOW()
      WHERE id = ?
        AND status = 'pending'
    `,
    [
      status,
      counterOfferId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Expire Other Counter Offers
|--------------------------------------------------------------------------
*/

const expireOtherCounterOffers = async (
  {
    bookingId,
    acceptedCounterOfferId = null
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  let query = `
    UPDATE booking_counter_offers
    SET
      status = 'expired',
      updated_at = NOW()
    WHERE booking_id = ?
      AND status = 'pending'
  `;

  const values = [bookingId];

  if (acceptedCounterOfferId) {
    query += " AND id <> ?";
    values.push(acceptedCounterOfferId);
  }

  const [result] = await executor.execute(
    query,
    values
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
    status,
    cancellationReason = null
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const timestampColumns = {
    confirmed: "confirmed_at",
    driver_on_the_way: "driver_on_the_way_at",
    driver_arrived: "driver_arrived_at",
    ride_started: "started_at",
    ride_completed: "completed_at",
    cancelled_by_user: "cancelled_at",
    cancelled_by_vendor: "cancelled_at",
    cancelled_by_admin: "cancelled_at"
  };

  const timestampColumn =
    timestampColumns[status] || null;

  let query = `
    UPDATE bookings
    SET
      status = ?,
      cancellation_reason = ?,
      updated_at = NOW()
  `;

  if (timestampColumn) {
    query += `, ${timestampColumn} = NOW()`;
  }

  query += `
    WHERE id = ?
      AND deleted_at IS NULL
  `;

  const [result] = await executor.execute(
    query,
    [
      status,
      cancellationReason,
      bookingId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Insert Booking Status History
|--------------------------------------------------------------------------
*/

const insertStatusHistory = async (
  {
    bookingId,
    oldStatus = null,
    newStatus,
    changedByType,
    changedById,
    remarks = null
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      INSERT INTO booking_status_history (
        booking_id,
        old_status,
        new_status,
        changed_by_type,
        changed_by_id,
        remarks,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, NOW())
    `,
    [
      bookingId,
      oldStatus,
      newStatus,
      changedByType,
      changedById,
      remarks
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Get Booking Status History
|--------------------------------------------------------------------------
*/

const getStatusHistory = async (
  bookingId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT *
      FROM booking_status_history
      WHERE booking_id = ?
      ORDER BY created_at ASC, id ASC
    `,
    [bookingId]
  );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Create Booking Assignment
|--------------------------------------------------------------------------
*/

const createAssignment = async (
  {
    bookingId,
    vendorId,
    driverId,
    vehicleId,
    commissionAmount,
    walletTransactionId,
    assignedByType,
    assignedById,
    status = "active"
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      INSERT INTO booking_assignments (
        booking_id,
        vendor_id,
        driver_id,
        vehicle_id,
        commission_amount,
        wallet_transaction_id,
        assigned_by_type,
        assigned_by_id,
        assigned_at,
        status,
        created_at,
        updated_at
      )
      VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), NOW()
      )
    `,
    [
      bookingId,
      vendorId,
      driverId,
      vehicleId,
      commissionAmount,
      walletTransactionId,
      assignedByType,
      assignedById,
      status
    ]
  );

  return result.insertId;
};

/*
|--------------------------------------------------------------------------
| Confirm Booking Assignment
|--------------------------------------------------------------------------
*/

const confirmBookingAssignment = async (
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
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE bookings
      SET
        vendor_id = ?,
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
        AND status IN (
          'vendor_accepted',
          'waiting_for_driver'
        )
        AND driver_id IS NULL
        AND vehicle_id IS NULL
        AND deleted_at IS NULL
    `,
    [
      vendorId,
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
| Find Assignment by Booking
|--------------------------------------------------------------------------
*/

const findAssignmentByBookingId = async (
  bookingId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        ba.*,
        d.full_name AS driver_name,
        d.mobile AS driver_mobile,
        vh.registration_number,
        vh.make,
        vh.model,
        vh.color
      FROM booking_assignments ba
      INNER JOIN drivers d
        ON d.id = ba.driver_id
      INNER JOIN vehicles vh
        ON vh.id = ba.vehicle_id
      WHERE ba.booking_id = ?
      ORDER BY ba.id DESC
      LIMIT 1
    `,
    [bookingId]
  );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Generic Booking List
|--------------------------------------------------------------------------
*/

const getBookings = async (
  {
    userId = null,
    vendorId = null,
    driverId = null,
    serviceType = null,
    status = null,
    search = null,
    dateFrom = null,
    dateTo = null,
    page = 1,
    limit = 20
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const where = [
    "b.deleted_at IS NULL"
  ];

  const values = [];

  if (userId) {
    where.push("b.user_id = ?");
    values.push(userId);
  }

  if (vendorId) {
    where.push("b.vendor_id = ?");
    values.push(vendorId);
  }

  if (driverId) {
    where.push("b.driver_id = ?");
    values.push(driverId);
  }

  if (serviceType) {
    where.push("b.service_type = ?");
    values.push(serviceType);
  }

  if (status) {
    where.push("b.status = ?");
    values.push(status);
  }

  if (dateFrom) {
    where.push("DATE(b.created_at) >= ?");
    values.push(dateFrom);
  }

  if (dateTo) {
    where.push("DATE(b.created_at) <= ?");
    values.push(dateTo);
  }

  if (search) {
    where.push(`
      (
        b.booking_number LIKE ?
        OR u.full_name LIKE ?
        OR u.mobile LIKE ?
        OR v.vendor_name LIKE ?
      )
    `);

    const searchValue = `%${search}%`;

    values.push(
      searchValue,
      searchValue,
      searchValue,
      searchValue
    );
  }

  const whereClause = where.join(" AND ");
  const offset = (page - 1) * limit;

  const [rows] = await executor.execute(
    `
      SELECT
        b.*,

        u.full_name AS user_name,
        u.mobile AS user_mobile,

        s.service_name,

        vt.vehicle_name AS vehicle_type_name,

        fc.city_name AS from_city_name,
        tc.city_name AS to_city_name,

        v.vendor_name,

        d.full_name AS driver_name,

        vh.registration_number,
        vh.make AS vehicle_make,
        vh.model AS vehicle_model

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

      LEFT JOIN vendors v
        ON v.id = b.vendor_id

      LEFT JOIN drivers d
        ON d.id = b.driver_id

      LEFT JOIN vehicles vh
        ON vh.id = b.vehicle_id

      WHERE ${whereClause}

      ORDER BY b.created_at DESC

      LIMIT ?
      OFFSET ?
    `,
    [
      ...values,
      Number(limit),
      Number(offset)
    ]
  );

  const [countRows] = await executor.execute(
    `
      SELECT COUNT(*) AS total

      FROM bookings b

      INNER JOIN users u
        ON u.id = b.user_id

      LEFT JOIN vendors v
        ON v.id = b.vendor_id

      WHERE ${whereClause}
    `,
    values
  );

  return {
    rows,
    total: Number(
      countRows[0]?.total || 0
    )
  };
};

/*
|--------------------------------------------------------------------------
| User Bookings
|--------------------------------------------------------------------------
*/

const getUserBookings = async (
  {
    userId,
    ...filters
  },
  connection = null
) => {
  return getBookings(
    {
      ...filters,
      userId
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Vendor Bookings
|--------------------------------------------------------------------------
*/

const getVendorBookings = async (
  {
    vendorId,
    ...filters
  },
  connection = null
) => {
  return getBookings(
    {
      ...filters,
      vendorId
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Driver Bookings
|--------------------------------------------------------------------------
*/

const getDriverBookings = async (
  {
    driverId,
    ...filters
  },
  connection = null
) => {
  return getBookings(
    {
      ...filters,
      driverId
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Admin Bookings
|--------------------------------------------------------------------------
*/

const getAllBookings = async (
  filters,
  connection = null
) => {
  return getBookings(
    filters,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Expire Booking
|--------------------------------------------------------------------------
*/

const expireBooking = async (
  bookingId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE bookings
      SET
        status = 'expired',
        updated_at = NOW()
      WHERE id = ?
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
| Expire Booking Vendor Requests
|--------------------------------------------------------------------------
*/

const expireVendorRequests = async (
  bookingId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_vendor_requests
      SET
        response_status = 'expired',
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
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  createBooking,
  findById,
  findByBookingNumber,
  bookingNumberExists,

  findEligibleVendors,

  createVendorRequests,
  findVendorRequest,
  getBookingVendorRequests,
  getPendingVendorRequests,
  updateVendorRequestStatus,

  lockBookingForVendorAcceptance,
  markVendorRequestAccepted,
  markOtherVendorRequestsLost,

  createCounterOffer,
  findCounterOfferById,
  getPendingCounterOffers,
  updateCounterOfferStatus,
  expireOtherCounterOffers,

  updateStatus,
  insertStatusHistory,
  getStatusHistory,

  createAssignment,
  confirmBookingAssignment,
  findAssignmentByBookingId,

  getBookings,
  getUserBookings,
  getVendorBookings,
  getDriverBookings,
  getAllBookings,

  expireBooking,
  expireVendorRequests
};