"use strict";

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
| Create Vendor Wallet
|--------------------------------------------------------------------------
*/

const create = async (
  {
    vendorId,
    openingBalance = 0,
    status = "active"
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const normalizedBalance =
    Number(openingBalance);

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
          ?,
          ?,
          ?,
          0,
          ?,
          NOW(),
          NOW()
        )
      `,
      [
        vendorId,
        normalizedBalance,
        normalizedBalance,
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
          vw.id,
          vw.vendor_id,
          vw.balance,
          vw.total_credit,
          vw.total_debit,
          vw.status,
          vw.created_at,
          vw.updated_at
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
          vw.id,
          vw.vendor_id,
          vw.balance,
          vw.total_credit,
          vw.total_debit,
          vw.status,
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
| Find Wallet by Vendor ID for Update
|--------------------------------------------------------------------------
|
| Commission deduction, reversal, refund aur adjustment ke waqt
| wallet row ko lock karta hai.
|
*/

const findByVendorIdForUpdate =
  async (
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
            vw.id,
            vw.vendor_id,
            vw.balance,
            vw.total_credit,
            vw.total_debit,
            vw.status,
            vw.created_at,
            vw.updated_at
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
| Get Vendor Wallet Details
|--------------------------------------------------------------------------
*/

const getDetailsByVendorId =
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
            vw.id,
            vw.vendor_id,

            vw.balance,
            vw.total_credit,
            vw.total_debit,

            vw.status,
            vw.created_at,
            vw.updated_at,

            v.vendor_name,
            v.owner_name
              AS vendor_owner_name,
            v.mobile
              AS vendor_mobile,
            v.email
              AS vendor_email,
            v.logo_url
              AS vendor_logo_url,
            v.status
              AS vendor_status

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
| Wallet Exists by Vendor ID
|--------------------------------------------------------------------------
*/

const existsByVendorId = async (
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
| Credit Active Wallet
|--------------------------------------------------------------------------
|
| Wallet balance aur total_credit dono atomic query mein update hote hain.
|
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

  const normalizedAmount =
    Number(amount);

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
        normalizedAmount,
        normalizedAmount,
        vendorId
      ]
    );

  return {
    affectedRows:
      result.affectedRows,
    changedRows:
      result.changedRows
  };
};

/*
|--------------------------------------------------------------------------
| Debit Active Wallet
|--------------------------------------------------------------------------
|
| Balance negative hone se rokne ke liye:
|
| AND balance >= ?
|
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

  const normalizedAmount =
    Number(amount);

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
        normalizedAmount,
        normalizedAmount,
        vendorId,
        normalizedAmount
      ]
    );

  return {
    affectedRows:
      result.affectedRows,
    changedRows:
      result.changedRows
  };
};

/*
|--------------------------------------------------------------------------
| Credit Locked Wallet
|--------------------------------------------------------------------------
|
| Transaction ke andar pehle wallet row lock ho chuki ho to status filter
| ke baghair controlled credit ke liye.
|
| Commission reversal aur approved refund mein use ho sakta hai.
|
*/

const creditWallet = async (
  {
    vendorId,
    amount
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const normalizedAmount =
    Number(amount);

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
        normalizedAmount,
        normalizedAmount,
        vendorId
      ]
    );

  return {
    affectedRows:
      result.affectedRows,
    changedRows:
      result.changedRows
  };
};

/*
|--------------------------------------------------------------------------
| Debit Locked Wallet
|--------------------------------------------------------------------------
|
| Controlled admin adjustment ya penalty ke liye.
| Negative wallet balance allow nahi hota.
|
*/

const debitWallet = async (
  {
    vendorId,
    amount
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const normalizedAmount =
    Number(amount);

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
        normalizedAmount,
        normalizedAmount,
        vendorId,
        normalizedAmount
      ]
    );

  return {
    affectedRows:
      result.affectedRows,
    changedRows:
      result.changedRows
  };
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

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| List Vendor Wallets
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
      v.owner_name
        AS vendor_owner_name,
      v.mobile
        AS vendor_mobile,
      v.email
        AS vendor_email,
      v.logo_url
        AS vendor_logo_url,
      v.status
        AS vendor_status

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

    values.push(
      status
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
| Count Vendor Wallets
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

    values.push(
      status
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
| Get Wallet Statistics
|--------------------------------------------------------------------------
*/

const getStatistics = async (
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          COUNT(*)
            AS total_wallets,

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
          ) AS total_balance,

          COALESCE(
            SUM(total_credit),
            0
          ) AS total_credit,

          COALESCE(
            SUM(total_debit),
            0
          ) AS total_debit,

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

  findById,
  findByVendorId,
  findByVendorIdForUpdate,

  getDetailsByVendorId,

  existsByVendorId,

  creditActiveWallet,
  debitActiveWallet,

  creditWallet,
  debitWallet,

  updateStatus,

  list,
  count,

  getStatistics
};