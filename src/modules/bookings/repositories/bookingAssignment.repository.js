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
| Create Booking Assignment
|--------------------------------------------------------------------------
*/

const create = async (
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
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        ?,
        NOW(),
        ?,
        NOW(),
        NOW()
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

  return findById(
    result.insertId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Find Assignment by ID
|--------------------------------------------------------------------------
*/

const findById = async (
  assignmentId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        ba.*
      FROM booking_assignments ba
      WHERE ba.id = ?
      LIMIT 1
    `,
    [assignmentId]
  );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Assignment by ID for Update
|--------------------------------------------------------------------------
*/

const findByIdForUpdate = async (
  assignmentId,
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
        ba.*
      FROM booking_assignments ba
      WHERE ba.id = ?
      LIMIT 1
      FOR UPDATE
    `,
    [assignmentId]
  );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Active Assignment by Booking
|--------------------------------------------------------------------------
*/

const findActiveByBookingId = async (
  bookingId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        ba.*
      FROM booking_assignments ba
      WHERE ba.booking_id = ?
        AND ba.status = 'active'
      ORDER BY
        ba.assigned_at DESC,
        ba.id DESC
      LIMIT 1
    `,
    [bookingId]
  );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Active Assignment by Booking for Update
|--------------------------------------------------------------------------
*/

const findActiveByBookingIdForUpdate =
  async (
    bookingId,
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
          ba.*
        FROM booking_assignments ba
        WHERE ba.booking_id = ?
          AND ba.status = 'active'
        ORDER BY
          ba.assigned_at DESC,
          ba.id DESC
        LIMIT 1
        FOR UPDATE
      `,
      [bookingId]
    );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Get Assignment Details
|--------------------------------------------------------------------------
*/

const getDetailsById = async (
  assignmentId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        ba.*,

        b.booking_number,
        b.service_type,
        b.status AS booking_status,
        b.user_id,
        b.final_fare,

        v.vendor_name,
        v.mobile AS vendor_mobile,
        v.email AS vendor_email,

        d.full_name AS driver_name,
        d.mobile AS driver_mobile,
        d.profile_image_url AS driver_profile_image_url,
        d.status AS driver_status,
        d.availability_status AS driver_availability_status,

        vh.vehicle_type_id,
        vh.make AS vehicle_make,
        vh.model AS vehicle_model,
        vh.model_year AS vehicle_model_year,
        vh.registration_number,
        vh.color AS vehicle_color,
        vh.status AS vehicle_status,
        vh.availability_status AS vehicle_availability_status,

        vt.vehicle_name AS vehicle_type_name

      FROM booking_assignments ba

      INNER JOIN bookings b
        ON b.id = ba.booking_id

      INNER JOIN vendors v
        ON v.id = ba.vendor_id

      INNER JOIN drivers d
        ON d.id = ba.driver_id

      INNER JOIN vehicles vh
        ON vh.id = ba.vehicle_id

      INNER JOIN vehicle_types vt
        ON vt.id = vh.vehicle_type_id

      WHERE ba.id = ?

      LIMIT 1
    `,
    [assignmentId]
  );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Assignment Details by Booking
|--------------------------------------------------------------------------
*/

const getDetailsByBookingId = async (
  bookingId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        ba.*,

        b.booking_number,
        b.service_type,
        b.status AS booking_status,
        b.user_id,
        b.final_fare,

        v.vendor_name,
        v.mobile AS vendor_mobile,
        v.email AS vendor_email,

        d.full_name AS driver_name,
        d.mobile AS driver_mobile,
        d.profile_image_url AS driver_profile_image_url,
        d.status AS driver_status,
        d.availability_status AS driver_availability_status,

        vh.vehicle_type_id,
        vh.make AS vehicle_make,
        vh.model AS vehicle_model,
        vh.model_year AS vehicle_model_year,
        vh.registration_number,
        vh.color AS vehicle_color,
        vh.status AS vehicle_status,
        vh.availability_status AS vehicle_availability_status,

        vt.vehicle_name AS vehicle_type_name

      FROM booking_assignments ba

      INNER JOIN bookings b
        ON b.id = ba.booking_id

      INNER JOIN vendors v
        ON v.id = ba.vendor_id

      INNER JOIN drivers d
        ON d.id = ba.driver_id

      INNER JOIN vehicles vh
        ON vh.id = ba.vehicle_id

      INNER JOIN vehicle_types vt
        ON vt.id = vh.vehicle_type_id

      WHERE ba.booking_id = ?
        AND ba.status = 'active'

      ORDER BY
        ba.assigned_at DESC,
        ba.id DESC

      LIMIT 1
    `,
    [bookingId]
  );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Check Active Assignment Exists
|--------------------------------------------------------------------------
*/

const activeAssignmentExists = async (
  bookingId,
  connection = null
) => {
  const assignment =
    await findActiveByBookingId(
      bookingId,
      connection
    );

  return Boolean(assignment);
};

/*
|--------------------------------------------------------------------------
| Deactivate Assignment
|--------------------------------------------------------------------------
| Driver ya vehicle change karte waqt active assignment ka status
| "changed" kiya jayega.
|--------------------------------------------------------------------------
*/

const deactivate = async (
  {
    assignmentId,
    status = "changed"
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_assignments
      SET
        status = ?,
        updated_at = NOW()
      WHERE id = ?
        AND status = 'active'
    `,
    [
      status,
      assignmentId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Deactivate Active Booking Assignment
|--------------------------------------------------------------------------
| Booking ki active assignment ko changed, cancelled ya completed
| status mein update karta hai.
|--------------------------------------------------------------------------
*/

const deactivateByBookingId = async (
  {
    bookingId,
    status = "changed"
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_assignments
      SET
        status = ?,
        updated_at = NOW()
      WHERE booking_id = ?
        AND status = 'active'
    `,
    [
      status,
      bookingId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Assignment Driver
|--------------------------------------------------------------------------
| Normally replacement ke liye old assignment deactivate karke new record
| create karna preferred hai. Ye method exceptional correction ke liye hai.
|--------------------------------------------------------------------------
*/

const updateDriver = async (
  {
    assignmentId,
    driverId,
    assignedByType,
    assignedById
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_assignments
      SET
        driver_id = ?,
        assigned_by_type = ?,
        assigned_by_id = ?,
        assigned_at = NOW(),
        updated_at = NOW()
      WHERE id = ?
        AND status = 'active'
    `,
    [
      driverId,
      assignedByType,
      assignedById,
      assignmentId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Assignment Vehicle
|--------------------------------------------------------------------------
*/

const updateVehicle = async (
  {
    assignmentId,
    vehicleId,
    assignedByType,
    assignedById
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_assignments
      SET
        vehicle_id = ?,
        assigned_by_type = ?,
        assigned_by_id = ?,
        assigned_at = NOW(),
        updated_at = NOW()
      WHERE id = ?
        AND status = 'active'
    `,
    [
      vehicleId,
      assignedByType,
      assignedById,
      assignmentId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Update Wallet Transaction
|--------------------------------------------------------------------------
*/

const updateWalletTransaction = async (
  {
    assignmentId,
    walletTransactionId,
    commissionAmount
  },
  connection = null
) => {
  const executor = getExecutor(connection);

  const [result] = await executor.execute(
    `
      UPDATE booking_assignments
      SET
        wallet_transaction_id = ?,
        commission_amount = ?,
        updated_at = NOW()
      WHERE id = ?
    `,
    [
      walletTransactionId,
      commissionAmount,
      assignmentId
    ]
  );

  return result;
};

/*
|--------------------------------------------------------------------------
| Get Assignment History for Booking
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
        ba.*,

        d.full_name AS driver_name,
        d.mobile AS driver_mobile,

        vh.make AS vehicle_make,
        vh.model AS vehicle_model,
        vh.registration_number,
        vh.color AS vehicle_color

      FROM booking_assignments ba

      INNER JOIN drivers d
        ON d.id = ba.driver_id

      INNER JOIN vehicles vh
        ON vh.id = ba.vehicle_id

      WHERE ba.booking_id = ?

      ORDER BY
        ba.assigned_at DESC,
        ba.id DESC
    `,
    [bookingId]
  );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Get Driver Active Assignments
|--------------------------------------------------------------------------
*/

const getActiveByDriverId = async (
  driverId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        ba.*,
        b.booking_number,
        b.service_type,
        b.status AS booking_status
      FROM booking_assignments ba
      INNER JOIN bookings b
        ON b.id = ba.booking_id
      WHERE ba.driver_id = ?
        AND ba.status = 'active'
        AND b.status IN (
          'confirmed',
          'driver_on_the_way',
          'driver_arrived',
          'ride_started'
        )
        AND b.deleted_at IS NULL
      ORDER BY
        ba.assigned_at DESC
    `,
    [driverId]
  );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Get Vehicle Active Assignments
|--------------------------------------------------------------------------
*/

const getActiveByVehicleId = async (
  vehicleId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        ba.*,
        b.booking_number,
        b.service_type,
        b.status AS booking_status
      FROM booking_assignments ba
      INNER JOIN bookings b
        ON b.id = ba.booking_id
      WHERE ba.vehicle_id = ?
        AND ba.status = 'active'
        AND b.status IN (
          'confirmed',
          'driver_on_the_way',
          'driver_arrived',
          'ride_started'
        )
        AND b.deleted_at IS NULL
      ORDER BY
        ba.assigned_at DESC
    `,
    [vehicleId]
  );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Count Active Driver Assignments
|--------------------------------------------------------------------------
*/

const countActiveByDriverId = async (
  driverId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        COUNT(*) AS total
      FROM booking_assignments ba
      INNER JOIN bookings b
        ON b.id = ba.booking_id
      WHERE ba.driver_id = ?
        AND ba.status = 'active'
        AND b.status IN (
          'confirmed',
          'driver_on_the_way',
          'driver_arrived',
          'ride_started'
        )
        AND b.deleted_at IS NULL
    `,
    [driverId]
  );

  return Number(
    rows[0]?.total || 0
  );
};

/*
|--------------------------------------------------------------------------
| Count Active Vehicle Assignments
|--------------------------------------------------------------------------
*/

const countActiveByVehicleId = async (
  vehicleId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
      SELECT
        COUNT(*) AS total
      FROM booking_assignments ba
      INNER JOIN bookings b
        ON b.id = ba.booking_id
      WHERE ba.vehicle_id = ?
        AND ba.status = 'active'
        AND b.status IN (
          'confirmed',
          'driver_on_the_way',
          'driver_arrived',
          'ride_started'
        )
        AND b.deleted_at IS NULL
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
/*
|--------------------------------------------------------------------------
| Complete Assignment
|--------------------------------------------------------------------------
*/

const completeAssignment = async (
  assignmentId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
        UPDATE booking_assignments
        SET
          status = 'completed',
          updated_at = NOW()
        WHERE id = ?
          AND status = 'active'
      `,
      [
        assignmentId
      ]
    );

  return result;
};

module.exports = {
  create,

  findById,
  findByIdForUpdate,

  findActiveByBookingId,
  findActiveByBookingIdForUpdate,

  getDetailsById,
  getDetailsByBookingId,

  activeAssignmentExists,

  deactivate,
  deactivateByBookingId,
  completeAssignment,

  updateDriver,
  updateVehicle,
  updateWalletTransaction,

  getByBookingId,
  getActiveByDriverId,
  getActiveByVehicleId,

  countActiveByDriverId,
  countActiveByVehicleId
};