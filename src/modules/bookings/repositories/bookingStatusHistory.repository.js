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
| Create Booking Status History
|--------------------------------------------------------------------------
*/

const create = async (
  {
    bookingId,
    oldStatus = null,
    newStatus,
    changedByType,
    changedById = null,
    remarks = null
  },
  connection = null
) => {
  const executor =
    getExecutor(
      connection
    );

  const [result] =
    await executor.execute(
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
        VALUES (
          ?, ?, ?, ?, ?, ?, NOW()
        )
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

  return findById(
    result.insertId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Find Status History by ID
|--------------------------------------------------------------------------
*/

const findById = async (
  historyId,
  connection = null
) => {
  const executor =
    getExecutor(
      connection
    );

  const [rows] =
    await executor.execute(
      `
        SELECT
          bsh.id,
          bsh.booking_id,
          bsh.old_status,
          bsh.new_status,
          bsh.changed_by_type,
          bsh.changed_by_id,
          bsh.remarks,
          bsh.created_at
        FROM booking_status_history bsh
        WHERE bsh.id = ?
        LIMIT 1
      `,
      [
        historyId
      ]
    );

  return (
    rows[0] ||
    null
  );
};

/*
|--------------------------------------------------------------------------
| Get Latest Status History by Booking ID
|--------------------------------------------------------------------------
*/

const findLatestByBookingId =
  async (
    bookingId,
    connection = null
  ) => {
    const executor =
      getExecutor(
        connection
      );

    const [rows] =
      await executor.execute(
        `
          SELECT
            bsh.id,
            bsh.booking_id,
            bsh.old_status,
            bsh.new_status,
            bsh.changed_by_type,
            bsh.changed_by_id,
            bsh.remarks,
            bsh.created_at
          FROM booking_status_history bsh
          WHERE bsh.booking_id = ?
          ORDER BY
            bsh.created_at DESC,
            bsh.id DESC
          LIMIT 1
        `,
        [
          bookingId
        ]
      );

    return (
      rows[0] ||
      null
    );
  };

/*
|--------------------------------------------------------------------------
| Get Booking Status Timeline
|--------------------------------------------------------------------------
*/

const findByBookingId =
  async (
    bookingId,
    connection = null
  ) => {
    const executor =
      getExecutor(
        connection
      );

    const [rows] =
      await executor.execute(
        `
          SELECT
            bsh.id,
            bsh.booking_id,
            bsh.old_status,
            bsh.new_status,
            bsh.changed_by_type,
            bsh.changed_by_id,
            bsh.remarks,
            bsh.created_at
          FROM booking_status_history bsh
          WHERE bsh.booking_id = ?
          ORDER BY
            bsh.created_at ASC,
            bsh.id ASC
        `,
        [
          bookingId
        ]
      );

    return rows;
  };

/*
|--------------------------------------------------------------------------
| Get Paginated Booking Status Timeline
|--------------------------------------------------------------------------
*/

const findPaginatedByBookingId =
  async (
    {
      bookingId,
      limit = 50,
      offset = 0
    },
    connection = null
  ) => {
    const executor =
      getExecutor(
        connection
      );

    const normalizedLimit =
      Math.max(
        1,
        Math.min(
          100,
          Number(limit) ||
            50
        )
      );

    const normalizedOffset =
      Math.max(
        0,
        Number(offset) ||
          0
      );

    const [rows] =
      await executor.execute(
        `
          SELECT
            bsh.id,
            bsh.booking_id,
            bsh.old_status,
            bsh.new_status,
            bsh.changed_by_type,
            bsh.changed_by_id,
            bsh.remarks,
            bsh.created_at
          FROM booking_status_history bsh
          WHERE bsh.booking_id = ?
          ORDER BY
            bsh.created_at DESC,
            bsh.id DESC
          LIMIT ?
          OFFSET ?
        `,
        [
          bookingId,
          normalizedLimit,
          normalizedOffset
        ]
      );

    return rows;
  };

/*
|--------------------------------------------------------------------------
| Count Booking Status History
|--------------------------------------------------------------------------
*/

const countByBookingId =
  async (
    bookingId,
    connection = null
  ) => {
    const executor =
      getExecutor(
        connection
      );

    const [rows] =
      await executor.execute(
        `
          SELECT
            COUNT(*) AS total
          FROM booking_status_history
          WHERE booking_id = ?
        `,
        [
          bookingId
        ]
      );

    return Number(
      rows[0]?.total ||
      0
    );
  };

/*
|--------------------------------------------------------------------------
| Check Duplicate Status Transition
|--------------------------------------------------------------------------
| Same booking, same transition aur same actor ki latest entry ko compare karne
| ke liye helper. Service layer accidental duplicate history entries rok sakti hai.
*/

const findLatestMatchingTransition =
  async (
    {
      bookingId,
      oldStatus = null,
      newStatus,
      changedByType,
      changedById = null
    },
    connection = null
  ) => {
    const executor =
      getExecutor(
        connection
      );

    const [rows] =
      await executor.execute(
        `
          SELECT
            bsh.id,
            bsh.booking_id,
            bsh.old_status,
            bsh.new_status,
            bsh.changed_by_type,
            bsh.changed_by_id,
            bsh.remarks,
            bsh.created_at
          FROM booking_status_history bsh
          WHERE bsh.booking_id = ?
            AND bsh.old_status <=> ?
            AND bsh.new_status = ?
            AND bsh.changed_by_type = ?
            AND bsh.changed_by_id <=> ?
          ORDER BY
            bsh.created_at DESC,
            bsh.id DESC
          LIMIT 1
        `,
        [
          bookingId,
          oldStatus,
          newStatus,
          changedByType,
          changedById
        ]
      );

    return (
      rows[0] ||
      null
    );
  };

/*
|--------------------------------------------------------------------------
| Delete Booking Status History
|--------------------------------------------------------------------------
| Sirf transaction rollback-support ya controlled administrative maintenance
| ke liye. Normal application flow mein history records immutable rahenge.
*/

const deleteById = async (
  historyId,
  connection = null
) => {
  const executor =
    getExecutor(
      connection
    );

  const [result] =
    await executor.execute(
      `
        DELETE FROM booking_status_history
        WHERE id = ?
      `,
      [
        historyId
      ]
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
  findLatestByBookingId,
  findByBookingId,
  findPaginatedByBookingId,
  countByBookingId,
  findLatestMatchingTransition,
  deleteById
};
