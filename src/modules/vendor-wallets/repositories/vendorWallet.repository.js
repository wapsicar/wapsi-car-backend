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
| Create Vendor Wallet
|--------------------------------------------------------------------------
*/

const create = async (
  {
    vendorId,
    balance = 0,
    totalCredit = 0,
    totalDebit = 0,
    status = "active"
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        INSERT INTO vendor_wallets (
          vendor_id,
          balance,
          total_credit,
          total_debit,
          status,
          created_at,
          updated_at
        )
        VALUES (
          ?, ?, ?, ?, ?,
          NOW(), NOW()
        )
      `,
      [
        vendorId,
        balance,
        totalCredit,
        totalDebit,
        status
      ]
    );

  return findById(
    result.insertId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Create Vendor Wallet If Missing
|--------------------------------------------------------------------------
| Duplicate vendor_id ki surat mein existing wallet return hoga.
*/

const createIfMissing = async (
  {
    vendorId,
    status = "active"
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  await executor.execute(
    `
      INSERT INTO vendor_wallets (
        vendor_id,
        balance,
        total_credit,
        total_debit,
        status,
        created_at,
        updated_at
      )
      VALUES (
        ?, 0.00, 0.00, 0.00, ?,
        NOW(), NOW()
      )
      ON DUPLICATE KEY UPDATE
        vendor_id = VALUES(vendor_id)
    `,
    [
      vendorId,
      status
    ]
  );

  return findByVendorId(
    vendorId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Find Wallet by ID
|--------------------------------------------------------------------------
*/

const findById = async (
  walletId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          vw.*
        FROM vendor_wallets vw
        WHERE vw.id = ?
        LIMIT 1
      `,
      [walletId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Wallet by Vendor ID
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
          vw.*
        FROM vendor_wallets vw
        WHERE vw.vendor_id = ?
        LIMIT 1
      `,
      [vendorId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Wallet by Vendor ID for Update
|--------------------------------------------------------------------------
| Commission deduction, credit, refund aur reversal ke waqt row-level lock.
| Ye method sirf active database transaction ke andar use hona chahiye.
*/

const findByVendorIdForUpdate = async (
  vendorId,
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
          vw.*
        FROM vendor_wallets vw
        WHERE vw.vendor_id = ?
        LIMIT 1
        FOR UPDATE
      `,
      [vendorId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Wallet Exists
|--------------------------------------------------------------------------
*/

const exists = async (
  vendorId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          id
        FROM vendor_wallets
        WHERE vendor_id = ?
        LIMIT 1
      `,
      [vendorId]
    );

  return rows.length > 0;
};

/*
|--------------------------------------------------------------------------
| Get Wallet Balance
|--------------------------------------------------------------------------
*/

const getBalance = async (
  vendorId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          balance
        FROM vendor_wallets
        WHERE vendor_id = ?
        LIMIT 1
      `,
      [vendorId]
    );

  if (!rows[0]) {
    return null;
  }

  return Number(
    rows[0].balance || 0
  );
};

/*
|--------------------------------------------------------------------------
| Credit Wallet
|--------------------------------------------------------------------------
| Wallet balance aur lifetime total_credit dono update honge.
|
| Important:
| Accounting operation service layer ki transaction ke andar honi chahiye.
| Service pehle findByVendorIdForUpdate() se row lock karegi.
*/

const credit = async (
  {
    vendorId,
    amount
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vendor_wallets
        SET
          balance =
            balance + ?,

          total_credit =
            total_credit + ?,

          updated_at =
            NOW()

        WHERE vendor_id = ?
      `,
      [
        amount,
        amount,
        vendorId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Debit Wallet
|--------------------------------------------------------------------------
| Wallet balance aur lifetime total_debit dono update honge.
|
| Balance negative nahi hone diya jayega.
| affectedRows = 0 ka matlab:
| - wallet nahi mila
| - ya available balance required amount se kam tha
*/

const debit = async (
  {
    vendorId,
    amount
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vendor_wallets
        SET
          balance =
            balance - ?,

          total_debit =
            total_debit + ?,

          updated_at =
            NOW()

        WHERE vendor_id = ?
          AND balance >= ?
      `,
      [
        amount,
        amount,
        vendorId,
        amount
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Credit Wallet with Status Check
|--------------------------------------------------------------------------
| Sirf active wallet credit ho sakta hai.
*/

const creditActiveWallet = async (
  {
    vendorId,
    amount
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vendor_wallets
        SET
          balance =
            balance + ?,

          total_credit =
            total_credit + ?,

          updated_at =
            NOW()

        WHERE vendor_id = ?
          AND status = 'active'
      `,
      [
        amount,
        amount,
        vendorId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Debit Active Wallet
|--------------------------------------------------------------------------
| Commission sirf active wallet se deduct hogi.
| Balance negative nahi hoga.
*/

const debitActiveWallet = async (
  {
    vendorId,
    amount
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vendor_wallets
        SET
          balance =
            balance - ?,

          total_debit =
            total_debit + ?,

          updated_at =
            NOW()

        WHERE vendor_id = ?
          AND status = 'active'
          AND balance >= ?
      `,
      [
        amount,
        amount,
        vendorId,
        amount
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Set Exact Balance
|--------------------------------------------------------------------------
| Sirf exceptional admin reconciliation ya controlled migration mein use karein.
| Normal credit/debit ke liye ye method use nahi hona chahiye.
*/

const setBalance = async (
  {
    vendorId,
    balance
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vendor_wallets
        SET
          balance = ?,
          updated_at = NOW()
        WHERE vendor_id = ?
      `,
      [
        balance,
        vendorId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Wallet Status
|--------------------------------------------------------------------------
*/

const updateStatus = async (
  {
    vendorId,
    status
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE vendor_wallets
        SET
          status = ?,
          updated_at = NOW()
        WHERE vendor_id = ?
      `,
      [
        status,
        vendorId
      ]
    );

  return result;
};

/*
|--------------------------------------------------------------------------
| Activate Wallet
|--------------------------------------------------------------------------
*/

const activate = async (
  vendorId,
  connection = null
) => {
  return updateStatus(
    {
      vendorId,
      status: "active"
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Block Wallet
|--------------------------------------------------------------------------
*/

const block = async (
  vendorId,
  connection = null
) => {
  return updateStatus(
    {
      vendorId,
      status: "blocked"
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Deactivate Wallet
|--------------------------------------------------------------------------
*/

const deactivate = async (
  vendorId,
  connection = null
) => {
  return updateStatus(
    {
      vendorId,
      status: "inactive"
    },
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Get Wallet with Vendor Details
|--------------------------------------------------------------------------
*/

const getDetailsByVendorId = async (
  vendorId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          vw.id,
          vw.vendor_id,
          vw.balance,
          vw.total_credit,
          vw.total_debit,
          vw.status,
          vw.created_at,
          vw.updated_at,

          v.vendor_name,
          v.owner_name,
          v.mobile,
          v.email,
          v.logo_url,

          CASE
            WHEN vw.status = 'active'
              THEN 1
            ELSE 0
          END AS can_transact

        FROM vendor_wallets vw

        INNER JOIN vendors v
          ON v.id = vw.vendor_id

        WHERE vw.vendor_id = ?

        LIMIT 1
      `,
      [vendorId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Wallet Summary
|--------------------------------------------------------------------------
*/

const getSummary = async (
  vendorId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          vw.id
            AS wallet_id,

          vw.vendor_id,

          vw.balance,
          vw.total_credit,
          vw.total_debit,
          vw.status,

          (
            SELECT
              COUNT(*)
            FROM vendor_wallet_transactions vwt
            WHERE vwt.vendor_id = vw.vendor_id
          ) AS total_transactions,

          (
            SELECT
              COUNT(*)
            FROM vendor_wallet_transactions vwt
            WHERE vwt.vendor_id = vw.vendor_id
              AND vwt.transaction_type =
                'commission_deduction'
          ) AS total_commission_deductions,

          (
            SELECT
              COALESCE(
                SUM(vwt.amount),
                0
              )
            FROM vendor_wallet_transactions vwt
            WHERE vwt.vendor_id = vw.vendor_id
              AND vwt.transaction_type =
                'commission_deduction'
          ) AS total_commission_amount,

          (
            SELECT
              COUNT(*)
            FROM vendor_wallet_transactions vwt
            WHERE vwt.vendor_id = vw.vendor_id
              AND vwt.transaction_type =
                'commission_reversal'
          ) AS total_commission_reversals,

          (
            SELECT
              COALESCE(
                SUM(vwt.amount),
                0
              )
            FROM vendor_wallet_transactions vwt
            WHERE vwt.vendor_id = vw.vendor_id
              AND vwt.transaction_type =
                'commission_reversal'
          ) AS total_commission_reversal_amount,

          vw.created_at,
          vw.updated_at

        FROM vendor_wallets vw

        WHERE vw.vendor_id = ?

        LIMIT 1
      `,
      [vendorId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| List Wallets
|--------------------------------------------------------------------------
*/

const list = async (
  {
    status = null,
    search = null,
    minimumBalance = null,
    maximumBalance = null,
    limit = 20,
    offset = 0
  } = {},
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      vw.id,
      vw.vendor_id,
      vw.balance,
      vw.total_credit,
      vw.total_debit,
      vw.status,
      vw.created_at,
      vw.updated_at,

      v.vendor_name,
      v.owner_name,
      v.mobile,
      v.email,
      v.logo_url

    FROM vendor_wallets vw

    INNER JOIN vendors v
      ON v.id = vw.vendor_id

    WHERE 1 = 1
  `;

  const values = [];

  if (status) {
    sql += `
      AND vw.status = ?
    `;

    values.push(status);
  }

  if (search) {
    sql += `
      AND (
        v.vendor_name LIKE ?
        OR v.owner_name LIKE ?
        OR v.mobile LIKE ?
        OR v.email LIKE ?
      )
    `;

    const searchValue =
      `%${search}%`;

    values.push(
      searchValue,
      searchValue,
      searchValue,
      searchValue
    );
  }

  if (
    minimumBalance !== null &&
    minimumBalance !== undefined
  ) {
    sql += `
      AND vw.balance >= ?
    `;

    values.push(
      minimumBalance
    );
  }

  if (
    maximumBalance !== null &&
    maximumBalance !== undefined
  ) {
    sql += `
      AND vw.balance <= ?
    `;

    values.push(
      maximumBalance
    );
  }

  sql += `
    ORDER BY
      vw.updated_at DESC,
      vw.id DESC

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
| Count Wallets
|--------------------------------------------------------------------------
*/

const count = async (
  {
    status = null,
    search = null,
    minimumBalance = null,
    maximumBalance = null
  } = {},
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      COUNT(*) AS total

    FROM vendor_wallets vw

    INNER JOIN vendors v
      ON v.id = vw.vendor_id

    WHERE 1 = 1
  `;

  const values = [];

  if (status) {
    sql += `
      AND vw.status = ?
    `;

    values.push(status);
  }

  if (search) {
    sql += `
      AND (
        v.vendor_name LIKE ?
        OR v.owner_name LIKE ?
        OR v.mobile LIKE ?
        OR v.email LIKE ?
      )
    `;

    const searchValue =
      `%${search}%`;

    values.push(
      searchValue,
      searchValue,
      searchValue,
      searchValue
    );
  }

  if (
    minimumBalance !== null &&
    minimumBalance !== undefined
  ) {
    sql += `
      AND vw.balance >= ?
    `;

    values.push(
      minimumBalance
    );
  }

  if (
    maximumBalance !== null &&
    maximumBalance !== undefined
  ) {
    sql += `
      AND vw.balance <= ?
    `;

    values.push(
      maximumBalance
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
| Get Global Wallet Statistics
|--------------------------------------------------------------------------
*/

const getGlobalStatistics = async (
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          COUNT(*) AS total_wallets,

          SUM(
            CASE
              WHEN status = 'active'
                THEN 1
              ELSE 0
            END
          ) AS active_wallets,

          SUM(
            CASE
              WHEN status = 'blocked'
                THEN 1
              ELSE 0
            END
          ) AS blocked_wallets,

          SUM(
            CASE
              WHEN status = 'inactive'
                THEN 1
              ELSE 0
            END
          ) AS inactive_wallets,

          COALESCE(
            SUM(balance),
            0
          ) AS combined_balance,

          COALESCE(
            SUM(total_credit),
            0
          ) AS combined_total_credit,

          COALESCE(
            SUM(total_debit),
            0
          ) AS combined_total_debit,

          COALESCE(
            AVG(balance),
            0
          ) AS average_balance,

          COALESCE(
            MIN(balance),
            0
          ) AS minimum_balance,

          COALESCE(
            MAX(balance),
            0
          ) AS maximum_balance

        FROM vendor_wallets
      `
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  create,
  createIfMissing,

  findById,
  findByVendorId,
  findByVendorIdForUpdate,

  exists,
  getBalance,

  credit,
  debit,

  creditActiveWallet,
  debitActiveWallet,

  setBalance,

  updateStatus,
  activate,
  block,
  deactivate,

  getDetailsByVendorId,
  getSummary,

  list,
  count,

  getGlobalStatistics
};