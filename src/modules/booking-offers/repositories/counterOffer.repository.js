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
| Create Counter Offer
|--------------------------------------------------------------------------
*/

const create = async (
  {
    bookingId,
    vendorId,
    userId,
    offeredBy = "vendor",
    amount,
    status = "pending",
    expiresAt
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        INSERT INTO booking_counter_offers (
          booking_id,
          vendor_id,
          user_id,
          offered_by,
          amount,
          status,
          expires_at,
          responded_at,
          created_at,
          updated_at
        )
        VALUES (
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          NULL,
          NOW(),
          NOW()
        )
      `,
      [
        bookingId,
        vendorId,
        userId,
        offeredBy,
        amount,
        status,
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
| Find Counter Offer by ID
|--------------------------------------------------------------------------
*/

const findById = async (
  counterOfferId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          bco.*
        FROM booking_counter_offers bco
        WHERE bco.id = ?
        LIMIT 1
      `,
      [counterOfferId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Counter Offer for Update
|--------------------------------------------------------------------------
*/

const findByIdForUpdate = async (
  counterOfferId,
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
          bco.*
        FROM booking_counter_offers bco
        WHERE bco.id = ?
        LIMIT 1
        FOR UPDATE
      `,
      [counterOfferId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Pending Counter Offer by Booking and Vendor
|--------------------------------------------------------------------------
*/

const findPendingByBookingAndVendor =
  async (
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
            bco.*
          FROM booking_counter_offers bco
          WHERE bco.booking_id = ?
            AND bco.vendor_id = ?
            AND bco.status = 'pending'
            AND bco.expires_at > NOW()
          ORDER BY
            bco.created_at DESC,
            bco.id DESC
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
| Find Pending Counter Offer for Update
|--------------------------------------------------------------------------
*/

const findPendingByBookingAndVendorForUpdate =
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
            bco.*
          FROM booking_counter_offers bco
          WHERE bco.booking_id = ?
            AND bco.vendor_id = ?
            AND bco.status = 'pending'
          ORDER BY
            bco.created_at DESC,
            bco.id DESC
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
| Get Counter Offers by Booking
|--------------------------------------------------------------------------
*/

const getByBookingId = async (
  bookingId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          bco.*,

          v.vendor_name,
          v.owner_name,
          v.mobile AS vendor_mobile,
          v.email AS vendor_email,
          v.logo_url AS vendor_logo_url

        FROM booking_counter_offers bco

        INNER JOIN vendors v
          ON v.id = bco.vendor_id

        WHERE bco.booking_id = ?

        ORDER BY
          bco.created_at DESC,
          bco.id DESC
      `,
      [bookingId]
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Get Pending Counter Offers for User
|--------------------------------------------------------------------------
*/

const getPendingForUser = async (
  {
    userId,
    bookingId = null,
    page = 1,
    limit = 20
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const normalizedPage =
    Math.max(
      Number(page) || 1,
      1
    );

  const normalizedLimit =
    Math.min(
      Math.max(
        Number(limit) || 20,
        1
      ),
      100
    );

  const offset =
    (
      normalizedPage - 1
    ) * normalizedLimit;

  const conditions = [
    "bco.user_id = ?",
    "bco.status = 'pending'",
    "bco.expires_at > NOW()",
    "b.vendor_id IS NULL",
    "b.status IN ('searching_vendor', 'counter_offer_pending')",
    "b.deleted_at IS NULL"
  ];

  const values = [
    userId
  ];

  if (bookingId) {
    conditions.push(
      "bco.booking_id = ?"
    );

    values.push(
      bookingId
    );
  }

  const [rows] =
    await executor.execute(
      `
        SELECT
          bco.*,

          b.booking_number,
          b.service_id,
          b.service_type,
          b.vehicle_type_id,
          b.from_city_id,
          b.to_city_id,
          b.airport_id,
          b.user_offered_fare,
          b.status AS booking_status,
          b.expires_at AS booking_expires_at,

          v.vendor_name,
          v.owner_name,
          v.mobile AS vendor_mobile,
          v.logo_url AS vendor_logo_url

        FROM booking_counter_offers bco

        INNER JOIN bookings b
          ON b.id = bco.booking_id

        INNER JOIN vendors v
          ON v.id = bco.vendor_id

        WHERE
          ${conditions.join(
            "\nAND "
          )}

        ORDER BY
          bco.created_at DESC,
          bco.id DESC

        LIMIT ?
        OFFSET ?
      `,
      [
        ...values,
        normalizedLimit,
        offset
      ]
    );

  const [countRows] =
    await executor.execute(
      `
        SELECT
          COUNT(*) AS total

        FROM booking_counter_offers bco

        INNER JOIN bookings b
          ON b.id = bco.booking_id

        WHERE
          ${conditions.join(
            "\nAND "
          )}
      `,
      values
    );

  const total =
    Number(
      countRows[0]?.total || 0
    );

  return {
    rows,

    pagination: {
      page:
        normalizedPage,

      limit:
        normalizedLimit,

      total,

      totalPages:
        Math.ceil(
          total /
          normalizedLimit
        )
    }
  };
};

/*
|--------------------------------------------------------------------------
| Accept Counter Offer
|--------------------------------------------------------------------------
*/

const markAccepted = async (
  counterOfferId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE booking_counter_offers
        SET
          status = 'accepted',
          responded_at = NOW(),
          updated_at = NOW()
        WHERE id = ?
          AND status = 'pending'
          AND expires_at > NOW()
      `,
      [counterOfferId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Reject Counter Offer
|--------------------------------------------------------------------------
*/

const markRejected = async (
  counterOfferId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE booking_counter_offers
        SET
          status = 'rejected',
          responded_at = NOW(),
          updated_at = NOW()
        WHERE id = ?
          AND status = 'pending'
      `,
      [counterOfferId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Expire Counter Offer
|--------------------------------------------------------------------------
*/

const markExpired = async (
  counterOfferId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE booking_counter_offers
        SET
          status = 'expired',
          updated_at = NOW()
        WHERE id = ?
          AND status = 'pending'
          AND expires_at <= NOW()
      `,
      [counterOfferId]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Expire Pending Counter Offers for Booking
|--------------------------------------------------------------------------
*/

const expirePendingByBookingId =
  async (
    {
      bookingId,
      excludeCounterOfferId = null
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    let sql = `
      UPDATE booking_counter_offers
      SET
        status = 'expired',
        updated_at = NOW()
      WHERE booking_id = ?
        AND status = 'pending'
    `;

    const values = [
      bookingId
    ];

    if (excludeCounterOfferId) {
      sql += `
        AND id <> ?
      `;

      values.push(
        excludeCounterOfferId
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
| Reject Other Pending Counter Offers
|--------------------------------------------------------------------------
*/

const rejectOtherPendingByBookingId =
  async (
    {
      bookingId,
      acceptedCounterOfferId
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [result] =
      await executor.execute(
        `
          UPDATE booking_counter_offers
          SET
            status = 'rejected',
            responded_at =
              COALESCE(
                responded_at,
                NOW()
              ),
            updated_at = NOW()
          WHERE booking_id = ?
            AND id <> ?
            AND status = 'pending'
        `,
        [
          bookingId,
          acceptedCounterOfferId
        ]
      );

    return result;
  };

/*
|--------------------------------------------------------------------------
| Count Pending Counter Offers
|--------------------------------------------------------------------------
*/

const countPendingByBookingId =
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
          FROM booking_counter_offers
          WHERE booking_id = ?
            AND status = 'pending'
            AND expires_at > NOW()
        `,
        [bookingId]
      );

    return Number(
      rows[0]?.total || 0
    );
  };

/*
|--------------------------------------------------------------------------
| Check Vendor Pending Counter Offer Exists
|--------------------------------------------------------------------------
*/

const pendingVendorOfferExists =
  async (
    {
      bookingId,
      vendorId
    },
    connection = null
  ) => {
    const offer =
      await findPendingByBookingAndVendor(
        {
          bookingId,
          vendorId
        },
        connection
      );

    return Boolean(offer);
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

  findPendingByBookingAndVendor,
  findPendingByBookingAndVendorForUpdate,

  getByBookingId,
  getPendingForUser,

  markAccepted,
  markRejected,
  markExpired,

  expirePendingByBookingId,
  rejectOtherPendingByBookingId,

  countPendingByBookingId,
  pendingVendorOfferExists
};