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
| Create Wallet Transaction
|--------------------------------------------------------------------------
*/

const create = async (
  {
    vendorId,
    bookingId = null,

    transactionType,
    amount,

    balanceBefore,
    balanceAfter,

    paymentMethod = null,
    referenceNumber = null,
    description = null,
    receiptUrl = null,

    createdByAdminId = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        INSERT INTO vendor_wallet_transactions (
          vendor_id,
          booking_id,

          transaction_type,
          amount,

          balance_before,
          balance_after,

          payment_method,
          reference_number,
          description,
          receipt_url,

          created_by_admin_id,
          created_at
        )
        VALUES (
          ?, ?,
          ?, ?,
          ?, ?,
          ?, ?, ?, ?,
          ?, NOW()
        )
      `,
      [
        vendorId,
        bookingId,

        transactionType,
        amount,

        balanceBefore,
        balanceAfter,

        paymentMethod,
        referenceNumber,
        description,
        receiptUrl,

        createdByAdminId
      ]
    );

  return findById(
    result.insertId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Find Transaction by ID
|--------------------------------------------------------------------------
*/

const findById = async (
  transactionId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          vwt.*
        FROM vendor_wallet_transactions vwt
        WHERE vwt.id = ?
        LIMIT 1
      `,
      [transactionId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Transaction by ID for Update
|--------------------------------------------------------------------------
| Exceptional reconciliation ya controlled reversal ke liye row lock.
*/

const findByIdForUpdate = async (
  transactionId,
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
          vwt.*
        FROM vendor_wallet_transactions vwt
        WHERE vwt.id = ?
        LIMIT 1
        FOR UPDATE
      `,
      [transactionId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Transaction Detail
|--------------------------------------------------------------------------
*/

const getDetailsById = async (
  transactionId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          vwt.id,
          vwt.vendor_id,
          vwt.booking_id,

          vwt.transaction_type,
          vwt.amount,

          vwt.balance_before,
          vwt.balance_after,

          vwt.payment_method,
          vwt.reference_number,
          vwt.description,
          vwt.receipt_url,

          vwt.created_by_admin_id,
          vwt.created_at,

          v.vendor_name,
          v.owner_name
            AS vendor_owner_name,
          v.mobile
            AS vendor_mobile,
          v.email
            AS vendor_email,
          v.logo_url
            AS vendor_logo_url,

          b.booking_number,
          b.status
            AS booking_status,
          b.final_fare,
          b.commission_type,
          b.commission_percentage,
          b.commission_amount,

          a.full_name
            AS created_by_admin_name,
          a.email
            AS created_by_admin_email

        FROM vendor_wallet_transactions vwt

        INNER JOIN vendors v
          ON v.id = vwt.vendor_id

        LEFT JOIN bookings b
          ON b.id = vwt.booking_id

        LEFT JOIN admins a
          ON a.id =
            vwt.created_by_admin_id

        WHERE vwt.id = ?

        LIMIT 1
      `,
      [transactionId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Commission Deduction by Booking
|--------------------------------------------------------------------------
| Ek booking par commission dobara deduct hone se rokne ke liye.
*/

const findCommissionDeductionByBookingId =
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
            vwt.*
          FROM vendor_wallet_transactions vwt
          WHERE vwt.booking_id = ?
            AND vwt.transaction_type =
              'commission_deduction'
          ORDER BY
            vwt.id ASC
          LIMIT 1
        `,
        [bookingId]
      );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Find Commission Reversal by Booking
|--------------------------------------------------------------------------
| Ek booking ki commission multiple times reverse hone se rokne ke liye.
*/

const findCommissionReversalByBookingId =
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
            vwt.*
          FROM vendor_wallet_transactions vwt
          WHERE vwt.booking_id = ?
            AND vwt.transaction_type =
              'commission_reversal'
          ORDER BY
            vwt.id ASC
          LIMIT 1
        `,
        [bookingId]
      );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Commission Deduction Exists for Booking
|--------------------------------------------------------------------------
*/

const commissionDeductionExists =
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
            id
          FROM vendor_wallet_transactions
          WHERE booking_id = ?
            AND transaction_type =
              'commission_deduction'
          LIMIT 1
        `,
        [bookingId]
      );

    return rows.length > 0;
  };

/*
|--------------------------------------------------------------------------
| Commission Reversal Exists for Booking
|--------------------------------------------------------------------------
*/

const commissionReversalExists =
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
            id
          FROM vendor_wallet_transactions
          WHERE booking_id = ?
            AND transaction_type =
              'commission_reversal'
          LIMIT 1
        `,
        [bookingId]
      );

    return rows.length > 0;
  };

/*
|--------------------------------------------------------------------------
| Get Vendor Transactions
|--------------------------------------------------------------------------
*/

const getVendorTransactions = async (
  {
    vendorId,

    bookingId = null,
    transactionType = null,
    paymentMethod = null,

    fromDate = null,
    toDate = null,

    minimumAmount = null,
    maximumAmount = null,

    search = null,

    limit = 20,
    offset = 0
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      vwt.id,
      vwt.vendor_id,
      vwt.booking_id,

      vwt.transaction_type,
      vwt.amount,

      vwt.balance_before,
      vwt.balance_after,

      vwt.payment_method,
      vwt.reference_number,
      vwt.description,
      vwt.receipt_url,

      vwt.created_by_admin_id,
      vwt.created_at,

      b.booking_number,
      b.status
        AS booking_status

    FROM vendor_wallet_transactions vwt

    LEFT JOIN bookings b
      ON b.id = vwt.booking_id

    WHERE vwt.vendor_id = ?
  `;

  const values = [
    vendorId
  ];

  if (bookingId) {
    sql += `
      AND vwt.booking_id = ?
    `;

    values.push(
      bookingId
    );
  }

  if (transactionType) {
    sql += `
      AND vwt.transaction_type = ?
    `;

    values.push(
      transactionType
    );
  }

  if (paymentMethod) {
    sql += `
      AND vwt.payment_method = ?
    `;

    values.push(
      paymentMethod
    );
  }

  if (fromDate) {
    sql += `
      AND vwt.created_at >= ?
    `;

    values.push(
      fromDate
    );
  }

  if (toDate) {
    sql += `
      AND vwt.created_at <= ?
    `;

    values.push(
      toDate
    );
  }

  if (
    minimumAmount !== null &&
    minimumAmount !== undefined
  ) {
    sql += `
      AND vwt.amount >= ?
    `;

    values.push(
      minimumAmount
    );
  }

  if (
    maximumAmount !== null &&
    maximumAmount !== undefined
  ) {
    sql += `
      AND vwt.amount <= ?
    `;

    values.push(
      maximumAmount
    );
  }

  if (search) {
    sql += `
      AND (
        vwt.reference_number LIKE ?
        OR vwt.description LIKE ?
        OR b.booking_number LIKE ?
      )
    `;

    const searchValue =
      `%${search}%`;

    values.push(
      searchValue,
      searchValue,
      searchValue
    );
  }

  sql += `
    ORDER BY
      vwt.created_at DESC,
      vwt.id DESC

    LIMIT ?
    OFFSET ?
  `;

  values.push(
    Number(limit),
    Number(offset)
  );

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Count Vendor Transactions
|--------------------------------------------------------------------------
*/

const countVendorTransactions = async (
  {
    vendorId,

    bookingId = null,
    transactionType = null,
    paymentMethod = null,

    fromDate = null,
    toDate = null,

    minimumAmount = null,
    maximumAmount = null,

    search = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      COUNT(*) AS total

    FROM vendor_wallet_transactions vwt

    LEFT JOIN bookings b
      ON b.id = vwt.booking_id

    WHERE vwt.vendor_id = ?
  `;

  const values = [
    vendorId
  ];

  if (bookingId) {
    sql += `
      AND vwt.booking_id = ?
    `;

    values.push(
      bookingId
    );
  }

  if (transactionType) {
    sql += `
      AND vwt.transaction_type = ?
    `;

    values.push(
      transactionType
    );
  }

  if (paymentMethod) {
    sql += `
      AND vwt.payment_method = ?
    `;

    values.push(
      paymentMethod
    );
  }

  if (fromDate) {
    sql += `
      AND vwt.created_at >= ?
    `;

    values.push(
      fromDate
    );
  }

  if (toDate) {
    sql += `
      AND vwt.created_at <= ?
    `;

    values.push(
      toDate
    );
  }

  if (
    minimumAmount !== null &&
    minimumAmount !== undefined
  ) {
    sql += `
      AND vwt.amount >= ?
    `;

    values.push(
      minimumAmount
    );
  }

  if (
    maximumAmount !== null &&
    maximumAmount !== undefined
  ) {
    sql += `
      AND vwt.amount <= ?
    `;

    values.push(
      maximumAmount
    );
  }

  if (search) {
    sql += `
      AND (
        vwt.reference_number LIKE ?
        OR vwt.description LIKE ?
        OR b.booking_number LIKE ?
      )
    `;

    const searchValue =
      `%${search}%`;

    values.push(
      searchValue,
      searchValue,
      searchValue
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
| Get Booking Transactions
|--------------------------------------------------------------------------
*/

const getBookingTransactions = async (
  bookingId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          vwt.id,
          vwt.vendor_id,
          vwt.booking_id,

          vwt.transaction_type,
          vwt.amount,

          vwt.balance_before,
          vwt.balance_after,

          vwt.payment_method,
          vwt.reference_number,
          vwt.description,
          vwt.receipt_url,

          vwt.created_by_admin_id,
          vwt.created_at,

          v.vendor_name,
          v.owner_name
            AS vendor_owner_name,

          a.full_name
            AS created_by_admin_name

        FROM vendor_wallet_transactions vwt

        INNER JOIN vendors v
          ON v.id = vwt.vendor_id

        LEFT JOIN admins a
          ON a.id =
            vwt.created_by_admin_id

        WHERE vwt.booking_id = ?

        ORDER BY
          vwt.created_at ASC,
          vwt.id ASC
      `,
      [bookingId]
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| List All Transactions
|--------------------------------------------------------------------------
| Admin transaction listing.
*/

const list = async (
  {
    vendorId = null,
    bookingId = null,

    transactionType = null,
    paymentMethod = null,

    createdByAdminId = null,

    fromDate = null,
    toDate = null,

    minimumAmount = null,
    maximumAmount = null,

    search = null,

    limit = 20,
    offset = 0
  } = {},
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      vwt.id,
      vwt.vendor_id,
      vwt.booking_id,

      vwt.transaction_type,
      vwt.amount,

      vwt.balance_before,
      vwt.balance_after,

      vwt.payment_method,
      vwt.reference_number,
      vwt.description,
      vwt.receipt_url,

      vwt.created_by_admin_id,
      vwt.created_at,

      v.vendor_name,
      v.owner_name
        AS vendor_owner_name,
      v.mobile
        AS vendor_mobile,

      b.booking_number,
      b.status
        AS booking_status,

      a.full_name
        AS created_by_admin_name

    FROM vendor_wallet_transactions vwt

    INNER JOIN vendors v
      ON v.id = vwt.vendor_id

    LEFT JOIN bookings b
      ON b.id = vwt.booking_id

    LEFT JOIN admins a
      ON a.id =
        vwt.created_by_admin_id

    WHERE 1 = 1
  `;

  const values = [];

  if (vendorId) {
    sql += `
      AND vwt.vendor_id = ?
    `;

    values.push(
      vendorId
    );
  }

  if (bookingId) {
    sql += `
      AND vwt.booking_id = ?
    `;

    values.push(
      bookingId
    );
  }

  if (transactionType) {
    sql += `
      AND vwt.transaction_type = ?
    `;

    values.push(
      transactionType
    );
  }

  if (paymentMethod) {
    sql += `
      AND vwt.payment_method = ?
    `;

    values.push(
      paymentMethod
    );
  }

  if (createdByAdminId) {
    sql += `
      AND vwt.created_by_admin_id = ?
    `;

    values.push(
      createdByAdminId
    );
  }

  if (fromDate) {
    sql += `
      AND vwt.created_at >= ?
    `;

    values.push(
      fromDate
    );
  }

  if (toDate) {
    sql += `
      AND vwt.created_at <= ?
    `;

    values.push(
      toDate
    );
  }

  if (
    minimumAmount !== null &&
    minimumAmount !== undefined
  ) {
    sql += `
      AND vwt.amount >= ?
    `;

    values.push(
      minimumAmount
    );
  }

  if (
    maximumAmount !== null &&
    maximumAmount !== undefined
  ) {
    sql += `
      AND vwt.amount <= ?
    `;

    values.push(
      maximumAmount
    );
  }

  if (search) {
    sql += `
      AND (
        v.vendor_name LIKE ?
        OR v.owner_name LIKE ?
        OR v.mobile LIKE ?
        OR vwt.reference_number LIKE ?
        OR vwt.description LIKE ?
        OR b.booking_number LIKE ?
      )
    `;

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

  sql += `
    ORDER BY
      vwt.created_at DESC,
      vwt.id DESC

    LIMIT ?
    OFFSET ?
  `;

  values.push(
    Number(limit),
    Number(offset)
  );

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Count All Transactions
|--------------------------------------------------------------------------
*/

const count = async (
  {
    vendorId = null,
    bookingId = null,

    transactionType = null,
    paymentMethod = null,

    createdByAdminId = null,

    fromDate = null,
    toDate = null,

    minimumAmount = null,
    maximumAmount = null,

    search = null
  } = {},
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      COUNT(*) AS total

    FROM vendor_wallet_transactions vwt

    INNER JOIN vendors v
      ON v.id = vwt.vendor_id

    LEFT JOIN bookings b
      ON b.id = vwt.booking_id

    WHERE 1 = 1
  `;

  const values = [];

  if (vendorId) {
    sql += `
      AND vwt.vendor_id = ?
    `;

    values.push(
      vendorId
    );
  }

  if (bookingId) {
    sql += `
      AND vwt.booking_id = ?
    `;

    values.push(
      bookingId
    );
  }

  if (transactionType) {
    sql += `
      AND vwt.transaction_type = ?
    `;

    values.push(
      transactionType
    );
  }

  if (paymentMethod) {
    sql += `
      AND vwt.payment_method = ?
    `;

    values.push(
      paymentMethod
    );
  }

  if (createdByAdminId) {
    sql += `
      AND vwt.created_by_admin_id = ?
    `;

    values.push(
      createdByAdminId
    );
  }

  if (fromDate) {
    sql += `
      AND vwt.created_at >= ?
    `;

    values.push(
      fromDate
    );
  }

  if (toDate) {
    sql += `
      AND vwt.created_at <= ?
    `;

    values.push(
      toDate
    );
  }

  if (
    minimumAmount !== null &&
    minimumAmount !== undefined
  ) {
    sql += `
      AND vwt.amount >= ?
    `;

    values.push(
      minimumAmount
    );
  }

  if (
    maximumAmount !== null &&
    maximumAmount !== undefined
  ) {
    sql += `
      AND vwt.amount <= ?
    `;

    values.push(
      maximumAmount
    );
  }

  if (search) {
    sql += `
      AND (
        v.vendor_name LIKE ?
        OR v.owner_name LIKE ?
        OR v.mobile LIKE ?
        OR vwt.reference_number LIKE ?
        OR vwt.description LIKE ?
        OR b.booking_number LIKE ?
      )
    `;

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
      sql,
      values
    );

  return Number(
    rows[0]?.total || 0
  );
};

/*
|--------------------------------------------------------------------------
| Get Vendor Transaction Summary
|--------------------------------------------------------------------------
*/

const getVendorSummary = async (
  {
    vendorId,
    fromDate = null,
    toDate = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      COUNT(*) AS total_transactions,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'credit'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_credit,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'commission_deduction'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_commission_deduction,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'commission_reversal'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_commission_reversal,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'refund'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_refund,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'adjustment'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_adjustment,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'penalty'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_penalty,

      COALESCE(
        MIN(balance_before),
        0
      ) AS minimum_balance_before,

      COALESCE(
        MAX(balance_after),
        0
      ) AS maximum_balance_after

    FROM vendor_wallet_transactions

    WHERE vendor_id = ?
  `;

  const values = [
    vendorId
  ];

  if (fromDate) {
    sql += `
      AND created_at >= ?
    `;

    values.push(
      fromDate
    );
  }

  if (toDate) {
    sql += `
      AND created_at <= ?
    `;

    values.push(
      toDate
    );
  }

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Global Transaction Summary
|--------------------------------------------------------------------------
*/

const getGlobalSummary = async (
  {
    fromDate = null,
    toDate = null
  } = {},
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      COUNT(*) AS total_transactions,

      COUNT(
        DISTINCT vendor_id
      ) AS unique_vendors,

      COUNT(
        DISTINCT booking_id
      ) AS unique_bookings,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'credit'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_credit,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'commission_deduction'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_commission_deduction,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'commission_reversal'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_commission_reversal,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'refund'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_refund,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'adjustment'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_adjustment,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'penalty'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_penalty

    FROM vendor_wallet_transactions

    WHERE 1 = 1
  `;

  const values = [];

  if (fromDate) {
    sql += `
      AND created_at >= ?
    `;

    values.push(
      fromDate
    );
  }

  if (toDate) {
    sql += `
      AND created_at <= ?
    `;

    values.push(
      toDate
    );
  }

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Daily Transaction Summary
|--------------------------------------------------------------------------
*/

const getDailySummary = async (
  {
    vendorId = null,
    fromDate = null,
    toDate = null
  } = {},
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      DATE(created_at)
        AS transaction_date,

      COUNT(*)
        AS total_transactions,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type IN (
              'credit',
              'refund',
              'commission_reversal'
            )
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_inflow,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type IN (
              'commission_deduction',
              'penalty'
            )
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_outflow,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'commission_deduction'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS commission_amount

    FROM vendor_wallet_transactions

    WHERE 1 = 1
  `;

  const values = [];

  if (vendorId) {
    sql += `
      AND vendor_id = ?
    `;

    values.push(
      vendorId
    );
  }

  if (fromDate) {
    sql += `
      AND created_at >= ?
    `;

    values.push(
      fromDate
    );
  }

  if (toDate) {
    sql += `
      AND created_at <= ?
    `;

    values.push(
      toDate
    );
  }

  sql += `
    GROUP BY
      DATE(created_at)

    ORDER BY
      transaction_date DESC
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
| Get Monthly Transaction Summary
|--------------------------------------------------------------------------
*/

const getMonthlySummary = async (
  {
    vendorId = null,
    year = null
  } = {},
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      YEAR(created_at)
        AS transaction_year,

      MONTH(created_at)
        AS transaction_month,

      COUNT(*)
        AS total_transactions,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'credit'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_credit,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'commission_deduction'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_commission_deduction,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'commission_reversal'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_commission_reversal,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'refund'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_refund,

      COALESCE(
        SUM(
          CASE
            WHEN transaction_type =
              'penalty'
              THEN amount
            ELSE 0
          END
        ),
        0
      ) AS total_penalty

    FROM vendor_wallet_transactions

    WHERE 1 = 1
  `;

  const values = [];

  if (vendorId) {
    sql += `
      AND vendor_id = ?
    `;

    values.push(
      vendorId
    );
  }

  if (year) {
    sql += `
      AND YEAR(created_at) = ?
    `;

    values.push(
      year
    );
  }

  sql += `
    GROUP BY
      YEAR(created_at),
      MONTH(created_at)

    ORDER BY
      transaction_year DESC,
      transaction_month DESC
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
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  create,

  findById,
  findByIdForUpdate,
  getDetailsById,

  findCommissionDeductionByBookingId,
  findCommissionReversalByBookingId,

  commissionDeductionExists,
  commissionReversalExists,

  getVendorTransactions,
  countVendorTransactions,

  getBookingTransactions,

  list,
  count,

  getVendorSummary,
  getGlobalSummary,

  getDailySummary,
  getMonthlySummary
};