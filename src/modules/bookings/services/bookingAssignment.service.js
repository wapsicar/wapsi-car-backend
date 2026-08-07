const database = require(
  "../../../config/database"
);

const bookingRepository = require(
  "../repositories/booking.repository"
);

const bookingAssignmentRepository =
  require(
    "../repositories/bookingAssignment.repository"
  );

const driverRepository = require(
  "../../drivers/repositories/driver.repository"
);

const vehicleRepository = require(
  "../../vehicles/repositories/vehicle.repository"
);

/*
|--------------------------------------------------------------------------
| Booking Assignment Constants
|--------------------------------------------------------------------------
*/

const ASSIGNABLE_BOOKING_STATUSES =
  new Set([
    "vendor_accepted",
    "waiting_for_driver",
    "confirmed"
  ]);

const ACTIVE_BOOKING_STATUSES =
  new Set([
    "confirmed",
    "driver_on_the_way",
    "driver_arrived",
    "ride_started"
  ]);

const ASSIGNED_BY_TYPES =
  new Set([
    "admin",
    "vendor",
    "system"
  ]);

/*
|--------------------------------------------------------------------------
| Service Error
|--------------------------------------------------------------------------
*/

const createServiceError = (
  message,
  statusCode = 400,
  code = "BOOKING_ASSIGNMENT_ERROR",
  details = null
) => {
  const error = new Error(message);

  error.statusCode = statusCode;
  error.code = code;

  if (details !== null) {
    error.details = details;
  }

  return error;
};

/*
|--------------------------------------------------------------------------
| Numeric ID Normalizer
|--------------------------------------------------------------------------
*/

const normalizeId = (
  value,
  fieldName
) => {
  const normalizedValue =
    Number(value);

  if (
    !Number.isSafeInteger(
      normalizedValue
    ) ||
    normalizedValue <= 0
  ) {
    throw createServiceError(
      `${fieldName} must be a valid positive integer`,
      422,
      "INVALID_IDENTIFIER",
      {
        field: fieldName
      }
    );
  }

  return normalizedValue;
};

/*
|--------------------------------------------------------------------------
| Money Normalizer
|--------------------------------------------------------------------------
*/

const normalizeMoney = (
  value,
  fieldName,
  {
    required = false,
    defaultValue = 0
  } = {}
) => {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    if (required) {
      throw createServiceError(
        `${fieldName} is required`,
        422,
        "REQUIRED_AMOUNT",
        {
          field: fieldName
        }
      );
    }

    return Number(
      Number(defaultValue).toFixed(2)
    );
  }

  const normalizedValue =
    Number(value);

  if (
    !Number.isFinite(
      normalizedValue
    ) ||
    normalizedValue < 0
  ) {
    throw createServiceError(
      `${fieldName} must be a valid non-negative amount`,
      422,
      "INVALID_AMOUNT",
      {
        field: fieldName
      }
    );
  }

  return Number(
    normalizedValue.toFixed(2)
  );
};

/*
|--------------------------------------------------------------------------
| Assigned By Type Normalizer
|--------------------------------------------------------------------------
*/

const normalizeAssignedByType = (
  assignedByType
) => {
  const normalizedValue =
    String(
      assignedByType || ""
    )
      .trim()
      .toLowerCase();

  if (
    !ASSIGNED_BY_TYPES.has(
      normalizedValue
    )
  ) {
    throw createServiceError(
      "assignedByType must be admin, vendor, or system",
      422,
      "INVALID_ASSIGNED_BY_TYPE"
    );
  }

  return normalizedValue;
};

/*
|--------------------------------------------------------------------------
| Resolve Booking Vehicle Type
|--------------------------------------------------------------------------
*/

const resolveBookingVehicleTypeId =
  (booking) => {
    const value =
      booking.vehicle_type_id ??
      null;

    if (
      value === null ||
      value === undefined
    ) {
      return null;
    }

    const normalizedValue =
      Number(value);

    return Number.isSafeInteger(
      normalizedValue
    ) &&
      normalizedValue > 0
      ? normalizedValue
      : null;
  };

/*
|--------------------------------------------------------------------------
| Resolve Booking Vendor
|--------------------------------------------------------------------------
*/

const resolveBookingVendorId = (
  booking
) => {
  const value =
    booking.vendor_id ??
    null;

  if (
    value === null ||
    value === undefined
    ) {
    return null;
  }

  const normalizedValue =
    Number(value);

  return Number.isSafeInteger(
    normalizedValue
  ) &&
    normalizedValue > 0
      ? normalizedValue
      : null;
};

/*
|--------------------------------------------------------------------------
| Assert Booking Can Be Assigned
|--------------------------------------------------------------------------
*/

const assertBookingAssignable = (
  booking
) => {
  if (!booking) {
    throw createServiceError(
      "Booking not found",
      404,
      "BOOKING_NOT_FOUND"
    );
  }

  const bookingStatus =
    String(
      booking.status || ""
    )
      .trim()
      .toLowerCase();

  if (
    ACTIVE_BOOKING_STATUSES.has(
      bookingStatus
    )
  ) {
    return;
  }

  if (
    !ASSIGNABLE_BOOKING_STATUSES.has(
      bookingStatus
    )
  ) {
    throw createServiceError(
      `Booking cannot be assigned while its status is ${bookingStatus || "unknown"}`,
      409,
      "BOOKING_NOT_ASSIGNABLE",
      {
        bookingStatus
      }
    );
  }
};

/*
|--------------------------------------------------------------------------
| Assert Vendor Matches Booking
|--------------------------------------------------------------------------
*/

const assertVendorMatchesBooking =
  ({
    booking,
    vendorId,
    assignedByType
  }) => {
    const bookingVendorId =
      resolveBookingVendorId(
        booking
      );

    if (
      assignedByType === "vendor" &&
      !bookingVendorId
    ) {
      throw createServiceError(
        "No accepted vendor is attached to this booking",
        409,
        "BOOKING_VENDOR_NOT_CONFIRMED"
      );
    }

    if (
      bookingVendorId &&
      bookingVendorId !== vendorId
    ) {
      throw createServiceError(
        "Selected vendor does not match the booking vendor",
        403,
        "BOOKING_VENDOR_MISMATCH",
        {
          bookingVendorId,
          selectedVendorId:
            vendorId
        }
      );
    }
  };

/*
|--------------------------------------------------------------------------
| Assert Driver Assignable
|--------------------------------------------------------------------------
*/

const assertDriverAssignable = (
  {
    driver,
    vendorId
  }
) => {
  if (!driver) {
    throw createServiceError(
      "Driver not found or is not available",
      409,
      "DRIVER_NOT_AVAILABLE"
    );
  }

  if (
    Number(driver.vendor_id) !==
    vendorId
  ) {
    throw createServiceError(
      "Driver does not belong to the selected vendor",
      403,
      "DRIVER_VENDOR_MISMATCH"
    );
  }

  if (
    driver.status !==
    "approved"
  ) {
    throw createServiceError(
      "Driver is not approved",
      409,
      "DRIVER_NOT_APPROVED"
    );
  }

  if (
    driver.availability_status !==
    "available"
  ) {
    throw createServiceError(
      "Driver is not currently available",
      409,
      "DRIVER_NOT_AVAILABLE"
    );
  }
};

/*
|--------------------------------------------------------------------------
| Assert Vehicle Assignable
|--------------------------------------------------------------------------
*/

const assertVehicleAssignable = (
  {
    vehicle,
    vendorId,
    requiredVehicleTypeId
  }
) => {
  if (!vehicle) {
    throw createServiceError(
      "Vehicle not found or is not available",
      409,
      "VEHICLE_NOT_AVAILABLE"
    );
  }

  if (
    Number(vehicle.vendor_id) !==
    vendorId
  ) {
    throw createServiceError(
      "Vehicle does not belong to the selected vendor",
      403,
      "VEHICLE_VENDOR_MISMATCH"
    );
  }

  if (
    vehicle.status !==
    "approved"
  ) {
    throw createServiceError(
      "Vehicle is not approved",
      409,
      "VEHICLE_NOT_APPROVED"
    );
  }

  if (
    vehicle.availability_status !==
    "available"
  ) {
    throw createServiceError(
      "Vehicle is not currently available",
      409,
      "VEHICLE_NOT_AVAILABLE"
    );
  }

  if (
    vehicle.ac_status !==
    "available"
  ) {
    throw createServiceError(
      "Vehicle AC is not available",
      409,
      "VEHICLE_AC_NOT_AVAILABLE"
    );
  }

  if (
    requiredVehicleTypeId &&
    Number(
      vehicle.vehicle_type_id
    ) !== requiredVehicleTypeId
  ) {
    throw createServiceError(
      "Vehicle type does not match the booking request",
      409,
      "VEHICLE_TYPE_MISMATCH",
      {
        requiredVehicleTypeId,
        selectedVehicleTypeId:
          Number(
            vehicle.vehicle_type_id
          )
      }
    );
  }
};

/*
|--------------------------------------------------------------------------
| Assign Booking
|--------------------------------------------------------------------------
*/

const assignBooking = async (
  {
    bookingId,
    vendorId,
    driverId,
    vehicleId,
    commissionAmount = null,
    assignedByType,
    assignedById
  }
) => {
  const normalizedBookingId =
    normalizeId(
      bookingId,
      "bookingId"
    );

  const normalizedVendorId =
    normalizeId(
      vendorId,
      "vendorId"
    );

  const normalizedDriverId =
    normalizeId(
      driverId,
      "driverId"
    );

  const normalizedVehicleId =
    normalizeId(
      vehicleId,
      "vehicleId"
    );

  const normalizedAssignedByType =
    normalizeAssignedByType(
      assignedByType
    );

  const normalizedAssignedById =
    normalizeId(
      assignedById,
      "assignedById"
    );

  const providedCommissionAmount =
    commissionAmount === null ||
    commissionAmount === undefined ||
    commissionAmount === ""
      ? null
      : normalizeMoney(
          commissionAmount,
          "commissionAmount"
        );

  const pool =
    database.getPool();

  const connection =
    await pool.getConnection();

  try {
    await connection.beginTransaction();

    const booking =
      await bookingRepository
        .findByIdForUpdate(
          normalizedBookingId,
          connection
        );

    assertBookingAssignable(
      booking
    );

    assertVendorMatchesBooking({
      booking,
      vendorId:
        normalizedVendorId,
      assignedByType:
        normalizedAssignedByType
    });

    const existingAssignment =
      await bookingAssignmentRepository
        .findActiveByBookingIdForUpdate(
          normalizedBookingId,
          connection
        );

    if (existingAssignment) {
      const sameAssignment =
        Number(
          existingAssignment.vendor_id
        ) === normalizedVendorId &&
        Number(
          existingAssignment.driver_id
        ) === normalizedDriverId &&
        Number(
          existingAssignment.vehicle_id
        ) === normalizedVehicleId;

      if (sameAssignment) {
        await connection.commit();

        return {
          assignment:
            await bookingAssignmentRepository
              .getDetailsById(
                existingAssignment.id
              ),

          alreadyAssigned:
            true
        };
      }

      throw createServiceError(
        "Booking already has an active driver and vehicle assignment",
        409,
        "BOOKING_ALREADY_ASSIGNED",
        {
          assignmentId:
            existingAssignment.id
        }
      );
    }

    const driver =
      await driverRepository
        .findAvailableForAssignmentForUpdate(
          {
            driverId:
              normalizedDriverId,
            vendorId:
              normalizedVendorId
          },
          connection
        );

    assertDriverAssignable({
      driver,
      vendorId:
        normalizedVendorId
    });

    const requiredVehicleTypeId =
      resolveBookingVehicleTypeId(
        booking
      );

    const vehicle =
      await vehicleRepository
        .findAvailableForAssignmentForUpdate(
          {
            vehicleId:
              normalizedVehicleId,
            vendorId:
              normalizedVendorId,
            vehicleTypeId:
              requiredVehicleTypeId
          },
          connection
        );

    assertVehicleAssignable({
      vehicle,
      vendorId:
        normalizedVendorId,
      requiredVehicleTypeId
    });

    const activeDriverAssignmentCount =
      await bookingAssignmentRepository
        .countActiveByDriverId(
          normalizedDriverId,
          connection
        );

    if (
      activeDriverAssignmentCount > 0
    ) {
      throw createServiceError(
        "Driver already has an active booking assignment",
        409,
        "DRIVER_ALREADY_ASSIGNED"
      );
    }

    const activeVehicleAssignmentCount =
      await bookingAssignmentRepository
        .countActiveByVehicleId(
          normalizedVehicleId,
          connection
        );

    if (
      activeVehicleAssignmentCount > 0
    ) {
      throw createServiceError(
        "Vehicle already has an active booking assignment",
        409,
        "VEHICLE_ALREADY_ASSIGNED"
      );
    }
        /*
    |--------------------------------------------------------------------------
    | Resolve Booking Fare
    |--------------------------------------------------------------------------
    */

    const bookingFare =
      normalizeMoney(
        booking.final_fare ??
          booking.user_offered_fare,
        "bookingFare",
        {
          required: true
        }
      );

    if (bookingFare <= 0) {
      throw createServiceError(
        "Booking fare must be greater than zero before assignment",
        409,
        "INVALID_BOOKING_FARE",
        {
          bookingFare
        }
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Resolve Commission
    |--------------------------------------------------------------------------
    */

    let finalCommissionAmount =
      providedCommissionAmount;

    let resolvedCommissionType =
      null;

    let resolvedCommissionValue =
      null;

    let commissionRuleId =
      null;

    if (
      finalCommissionAmount !== null &&
      normalizedAssignedByType ===
        "vendor"
    ) {
      throw createServiceError(
        "Vendor cannot manually override booking commission",
        403,
        "COMMISSION_OVERRIDE_NOT_ALLOWED"
      );
    }

    if (
      finalCommissionAmount === null
    ) {
      const [commissionRuleRows] =
        await connection.execute(
          `
            SELECT
              cr.id,
              cr.vendor_id,
              cr.service_id,
              cr.vehicle_type_id,
              cr.commission_type,
              cr.commission_value,
              cr.priority
            FROM commission_rules cr
            WHERE cr.status = 'active'
              AND (
                cr.vendor_id = ?
                OR cr.vendor_id IS NULL
              )
              AND (
                cr.service_id = ?
                OR cr.service_id IS NULL
              )
              AND (
                cr.vehicle_type_id = ?
                OR cr.vehicle_type_id IS NULL
              )
            ORDER BY
              (
                (cr.vendor_id IS NOT NULL) +
                (cr.service_id IS NOT NULL) +
                (cr.vehicle_type_id IS NOT NULL)
              ) DESC,
              cr.priority ASC,
              cr.id DESC
            LIMIT 1
          `,
          [
            normalizedVendorId,
            booking.service_id,
            booking.vehicle_type_id
          ]
        );

      const commissionRule =
        commissionRuleRows[0] ||
        null;

      if (!commissionRule) {
        throw createServiceError(
          "No active commission rule was found for this booking",
          409,
          "COMMISSION_RULE_NOT_FOUND",
          {
            vendorId:
              normalizedVendorId,
            serviceId:
              Number(
                booking.service_id
              ),
            vehicleTypeId:
              Number(
                booking.vehicle_type_id
              )
          }
        );
      }

      commissionRuleId =
        Number(
          commissionRule.id
        );

      resolvedCommissionType =
        commissionRule.commission_type;

      resolvedCommissionValue =
        normalizeMoney(
          commissionRule.commission_value,
          "commissionRule.commissionValue",
          {
            required: true
          }
        );

      if (
        resolvedCommissionType ===
        "percentage"
      ) {
        if (
          resolvedCommissionValue > 100
        ) {
          throw createServiceError(
            "Percentage commission cannot exceed 100 percent",
            500,
            "INVALID_COMMISSION_PERCENTAGE",
            {
              commissionRuleId,
              commissionPercentage:
                resolvedCommissionValue
            }
          );
        }

        finalCommissionAmount =
          Number(
            (
              bookingFare *
              resolvedCommissionValue /
              100
            ).toFixed(2)
          );
      } else if (
        resolvedCommissionType ===
        "fixed"
      ) {
        finalCommissionAmount =
          resolvedCommissionValue;
      } else {
        throw createServiceError(
          "Commission rule contains an unsupported commission type",
          500,
          "INVALID_COMMISSION_RULE_TYPE",
          {
            commissionRuleId,
            commissionType:
              resolvedCommissionType
          }
        );
      }
    } else {
      resolvedCommissionType =
        "fixed";

      resolvedCommissionValue =
        finalCommissionAmount;
    }

    finalCommissionAmount =
      normalizeMoney(
        finalCommissionAmount,
        "finalCommissionAmount",
        {
          required: true
        }
      );

    /*
    |--------------------------------------------------------------------------
    | Lock Vendor Wallet
    |--------------------------------------------------------------------------
    */

    const [walletRows] =
      await connection.execute(
        `
          SELECT
            id,
            vendor_id,
            balance,
            total_credit,
            total_debit,
            status
          FROM vendor_wallets
          WHERE vendor_id = ?
          LIMIT 1
          FOR UPDATE
        `,
        [
          normalizedVendorId
        ]
      );

    const wallet =
      walletRows[0] ||
      null;

    if (!wallet) {
      throw createServiceError(
        "Vendor wallet not found",
        404,
        "VENDOR_WALLET_NOT_FOUND"
      );
    }

    if (
      wallet.status !== "active"
    ) {
      throw createServiceError(
        "Vendor wallet is not active",
        409,
        "VENDOR_WALLET_NOT_ACTIVE",
        {
          walletStatus:
            wallet.status
        }
      );
    }

    const balanceBefore =
      normalizeMoney(
        wallet.balance,
        "wallet.balance",
        {
          required: true
        }
      );

    if (
      balanceBefore <
      finalCommissionAmount
    ) {
      throw createServiceError(
        "Vendor wallet balance is insufficient for booking commission",
        409,
        "INSUFFICIENT_VENDOR_WALLET_BALANCE",
        {
          balance:
            balanceBefore,
          required:
            finalCommissionAmount,
          shortage:
            Number(
              (
                finalCommissionAmount -
                balanceBefore
              ).toFixed(2)
            )
        }
      );
    }

    const balanceAfter =
      Number(
        (
          balanceBefore -
          finalCommissionAmount
        ).toFixed(2)
      );

    /*
    |--------------------------------------------------------------------------
    | Update Vendor Wallet
    |--------------------------------------------------------------------------
    */

    const [walletUpdateResult] =
      await connection.execute(
        `
          UPDATE vendor_wallets
          SET
            balance = ?,
            total_debit =
              total_debit + ?,
            updated_at = NOW()
          WHERE id = ?
            AND vendor_id = ?
            AND status = 'active'
        `,
        [
          balanceAfter,
          finalCommissionAmount,
          wallet.id,
          normalizedVendorId
        ]
      );

    if (
      walletUpdateResult.affectedRows !== 1
    ) {
      throw createServiceError(
        "Vendor wallet could not be updated",
        409,
        "VENDOR_WALLET_UPDATE_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Create Wallet Transaction
    |--------------------------------------------------------------------------
    */

    const transactionDescription =
      commissionRuleId
        ? `Commission deducted for booking ${booking.booking_number} using commission rule #${commissionRuleId}`
        : `Commission deducted for booking ${booking.booking_number} using manual override`;

    const referenceNumber =
      `BOOKING-COMMISSION-${normalizedBookingId}-${Date.now()}`;

    const [walletTransactionResult] =
      await connection.execute(
        `
          INSERT INTO
            vendor_wallet_transactions
          (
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
          VALUES
          (
            ?,
            ?,
            'commission_deduction',
            ?,
            ?,
            ?,
            'system',
            ?,
            ?,
            NULL,
            ?,
            NOW()
          )
        `,
        [
          normalizedVendorId,
          normalizedBookingId,
          finalCommissionAmount,
          balanceBefore,
          balanceAfter,
          referenceNumber,
          transactionDescription,
          normalizedAssignedByType ===
          "admin"
            ? normalizedAssignedById
            : null
        ]
      );

    const walletTransactionId =
      Number(
        walletTransactionResult.insertId
      );

    if (
      !Number.isSafeInteger(
        walletTransactionId
      ) ||
      walletTransactionId <= 0
    ) {
      throw createServiceError(
        "Wallet transaction could not be created",
        500,
        "WALLET_TRANSACTION_CREATE_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Create Booking Assignment
    |--------------------------------------------------------------------------
    */

    const assignment =
      await bookingAssignmentRepository
        .create(
          {
            bookingId:
              normalizedBookingId,
            vendorId:
              normalizedVendorId,
            driverId:
              normalizedDriverId,
            vehicleId:
              normalizedVehicleId,
            commissionAmount:
              finalCommissionAmount,
            walletTransactionId,
            assignedByType:
              normalizedAssignedByType,
            assignedById:
              normalizedAssignedById,
            status:
              "active"
          },
          connection
        );

    if (
      !assignment ||
      !assignment.id
    ) {
      throw createServiceError(
        "Booking assignment could not be created",
        500,
        "BOOKING_ASSIGNMENT_CREATE_FAILED"
      );
    }
        /*
    |--------------------------------------------------------------------------
    | Update Booking
    |--------------------------------------------------------------------------
    */

    const commissionPercentage =
      resolvedCommissionType ===
      "percentage"
        ? resolvedCommissionValue
        : null;

    const [bookingUpdateResult] =
      await connection.execute(
        `
          UPDATE bookings
          SET
            vendor_id = ?,
            driver_id = ?,
            vehicle_id = ?,
            final_fare =
              COALESCE(
                final_fare,
                user_offered_fare
              ),
            commission_type = ?,
            commission_percentage = ?,
            commission_amount = ?,
            status = 'confirmed',
            confirmed_at =
              COALESCE(
                confirmed_at,
                NOW()
              ),
            updated_at = NOW()
          WHERE id = ?
            AND status IN (
              'vendor_accepted',
              'waiting_for_driver',
              'confirmed'
            )
        `,
        [
          normalizedVendorId,
          normalizedDriverId,
          normalizedVehicleId,
          resolvedCommissionType,
          commissionPercentage,
          finalCommissionAmount,
          normalizedBookingId
        ]
      );

    if (
      bookingUpdateResult.affectedRows !== 1
    ) {
      throw createServiceError(
        "Booking could not be updated after assignment",
        409,
        "BOOKING_ASSIGNMENT_UPDATE_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Mark Driver Busy
    |--------------------------------------------------------------------------
    */

    const driverBusyResult =
      await driverRepository.markBusy(
        normalizedDriverId,
        connection
      );

    if (
      !driverBusyResult ||
      driverBusyResult.affectedRows !== 1
    ) {
      throw createServiceError(
        "Driver availability could not be updated",
        409,
        "DRIVER_BUSY_UPDATE_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Mark Vehicle Busy
    |--------------------------------------------------------------------------
    */

    const vehicleBusyResult =
      await vehicleRepository.markBusy(
        normalizedVehicleId,
        connection
      );

    if (
      !vehicleBusyResult ||
      vehicleBusyResult.affectedRows !== 1
    ) {
      throw createServiceError(
        "Vehicle availability could not be updated",
        409,
        "VEHICLE_BUSY_UPDATE_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Commit Transaction
    |--------------------------------------------------------------------------
    */

    await connection.commit();

    const assignmentDetails =
      await bookingAssignmentRepository
        .getDetailsById(
          assignment.id
        );

    return {
      assignment:
        assignmentDetails ||
        assignment,

      booking: {
        id:
          normalizedBookingId,
        bookingNumber:
          booking.booking_number,
        status:
          "confirmed",
        fare:
          bookingFare
      },

      commission: {
        ruleId:
          commissionRuleId,
        type:
          resolvedCommissionType,
        value:
          resolvedCommissionValue,
        amount:
          finalCommissionAmount
      },

      wallet: {
        transactionId:
          walletTransactionId,
        balanceBefore,
        balanceAfter
      },

      alreadyAssigned:
        false
    };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      error.rollbackError =
        rollbackError;
    }

    throw error;
  } finally {
    connection.release();
  }
};

/*
|--------------------------------------------------------------------------
| Get Assignment by ID
|--------------------------------------------------------------------------
*/

const getAssignmentById = async (
  assignmentId
) => {
  const normalizedAssignmentId =
    normalizeId(
      assignmentId,
      "assignmentId"
    );

  const assignment =
    await bookingAssignmentRepository
      .getDetailsById(
        normalizedAssignmentId
      );

  if (!assignment) {
    throw createServiceError(
      "Booking assignment not found",
      404,
      "BOOKING_ASSIGNMENT_NOT_FOUND"
    );
  }

  return assignment;
};

/*
|--------------------------------------------------------------------------
| Get Active Assignment by Booking ID
|--------------------------------------------------------------------------
*/

const getAssignmentByBookingId =
  async (
    bookingId
  ) => {
    const normalizedBookingId =
      normalizeId(
        bookingId,
        "bookingId"
      );

    const assignment =
      await bookingAssignmentRepository
        .getDetailsByBookingId(
          normalizedBookingId
        );

    if (!assignment) {
      throw createServiceError(
        "Active booking assignment not found",
        404,
        "BOOKING_ASSIGNMENT_NOT_FOUND"
      );
    }

    return assignment;
  };

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/
/*
|--------------------------------------------------------------------------
| Reassign Driver
|--------------------------------------------------------------------------
*/

const reassignDriver = async ({
  bookingId,
  newDriverId,
  assignedById,
  assignedByType = "admin"
}) => {
  const normalizedBookingId =
    normalizeId(
      bookingId,
      "bookingId"
    );

  const normalizedNewDriverId =
    normalizeId(
      newDriverId,
      "newDriverId"
    );

  const normalizedAssignedById =
    normalizeId(
      assignedById,
      "assignedById"
    );

  const normalizedAssignedByType =
    normalizeAssignedByType(
      assignedByType
    );

  const connection =
    await database.getPool().getConnection();

  try {
    await connection.beginTransaction();

    /*
    |--------------------------------------------------------------------------
    | Lock Active Assignment
    |--------------------------------------------------------------------------
    */

    const assignment =
      await bookingAssignmentRepository
        .findActiveByBookingIdForUpdate(
          normalizedBookingId,
          connection
        );

    if (!assignment) {
      throw createServiceError(
        "Active booking assignment not found",
        404,
        "BOOKING_ASSIGNMENT_NOT_FOUND"
      );
    }

    const assignmentId =
      normalizeId(
        assignment.id,
        "assignmentId"
      );

    const currentDriverId =
      assignment.driver_id
        ? Number(
            assignment.driver_id
          )
        : null;

    /*
    |--------------------------------------------------------------------------
    | Prevent Same Driver Reassignment
    |--------------------------------------------------------------------------
    */

    if (
      currentDriverId ===
      normalizedNewDriverId
    ) {
      throw createServiceError(
        "Selected driver is already assigned to this booking",
        409,
        "DRIVER_ALREADY_ASSIGNED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Lock New Driver
    |--------------------------------------------------------------------------
    */

    const newDriver =
      await driverRepository
        .findByIdForUpdate(
          normalizedNewDriverId,
          connection
        );

    if (!newDriver) {
      throw createServiceError(
        "New driver not found",
        404,
        "DRIVER_NOT_FOUND"
      );
    }

    assertDriverAssignable({
      driver:
        newDriver,
      vendorId:
        Number(
          assignment.vendor_id
        )
    });

    /*
    |--------------------------------------------------------------------------
    | Check New Driver Active Assignment
    |--------------------------------------------------------------------------
    */

    const activeDriverAssignmentCount =
      await bookingAssignmentRepository
        .countActiveByDriverId(
          normalizedNewDriverId,
          connection
        );

    if (
      activeDriverAssignmentCount > 0
    ) {
      throw createServiceError(
        "Selected driver already has an active booking assignment",
        409,
        "DRIVER_ALREADY_ASSIGNED_TO_BOOKING"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Lock Current Driver
    |--------------------------------------------------------------------------
    */

    if (currentDriverId) {
      await driverRepository
        .findByIdForUpdate(
          currentDriverId,
          connection
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Update Assignment Driver
    |--------------------------------------------------------------------------
    */

    const assignmentUpdateResult =
      await bookingAssignmentRepository
        .updateDriver(
          {
            assignmentId,
            driverId:
              normalizedNewDriverId,
            assignedByType:
              normalizedAssignedByType,
            assignedById:
              normalizedAssignedById
          },
          connection
        );

    const assignmentUpdated =
      assignmentUpdateResult === true ||
      assignmentUpdateResult?.affectedRows === 1 ||
      assignmentUpdateResult?.id;

    if (!assignmentUpdated) {
      throw createServiceError(
        "Booking assignment driver could not be updated",
        409,
        "BOOKING_DRIVER_REASSIGNMENT_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Update Booking Driver
    |--------------------------------------------------------------------------
    */

    const [
      bookingUpdateResult
    ] =
      await connection.execute(
        `
          UPDATE bookings
          SET
            driver_id = ?,
            updated_at = NOW()
          WHERE id = ?
            AND status IN (
              'vendor_accepted',
              'waiting_for_driver',
              'confirmed',
              'driver_on_the_way',
              'driver_arrived'
            )
        `,
        [
          normalizedNewDriverId,
          normalizedBookingId
        ]
      );

    if (
      bookingUpdateResult
        .affectedRows !== 1
    ) {
      throw createServiceError(
        "Booking driver could not be updated",
        409,
        "BOOKING_DRIVER_UPDATE_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Release Previous Driver
    |--------------------------------------------------------------------------
    */

    if (currentDriverId) {
      const [
        oldDriverUpdateResult
      ] =
        await connection.execute(
          `
            UPDATE drivers
            SET
              availability_status =
                'available',
              updated_at = NOW()
            WHERE id = ?
              AND availability_status =
                'busy'
              AND status = 'approved'
          `,
          [
            currentDriverId
          ]
        );

      if (
        oldDriverUpdateResult
          .affectedRows !== 1
      ) {
        throw createServiceError(
          "Previous driver availability could not be released",
          409,
          "PREVIOUS_DRIVER_RELEASE_FAILED"
        );
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Mark New Driver Busy
    |--------------------------------------------------------------------------
    */

    const newDriverBusyResult =
      await driverRepository
        .markBusy(
          normalizedNewDriverId,
          connection
        );

    const newDriverMarkedBusy =
      newDriverBusyResult === true ||
      newDriverBusyResult
        ?.affectedRows === 1;

    if (!newDriverMarkedBusy) {
      throw createServiceError(
        "New driver availability could not be updated",
        409,
        "NEW_DRIVER_BUSY_UPDATE_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Commit Transaction
    |--------------------------------------------------------------------------
    */

    await connection.commit();

    /*
    |--------------------------------------------------------------------------
    | Fetch Updated Assignment
    |--------------------------------------------------------------------------
    */

    const updatedAssignment =
      await bookingAssignmentRepository
        .getDetailsById(
          assignmentId
        );

    return {
      assignment:
        updatedAssignment || {
          ...assignment,
          driver_id:
            normalizedNewDriverId
        },

      booking: {
        id:
          normalizedBookingId
      },

      previousDriver: {
        id:
          currentDriverId,
        availabilityStatus:
          currentDriverId
            ? "available"
            : null
      },

      newDriver: {
        id:
          normalizedNewDriverId,
        availabilityStatus:
          "busy"
      },

      reassignedBy: {
        id:
          normalizedAssignedById,
        type:
          normalizedAssignedByType
      },

      walletDeducted:
        false
    };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      error.rollbackError =
        rollbackError;
    }

    throw error;
  } finally {
    connection.release();
  }
};


/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/
/*
|--------------------------------------------------------------------------
| Change Assigned Vehicle
|--------------------------------------------------------------------------
*/

const changeVehicle = async ({
  bookingId,
  newVehicleId,
  assignedById,
  assignedByType = "admin"
}) => {
  const normalizedBookingId =
    normalizeId(
      bookingId,
      "bookingId"
    );

  const normalizedNewVehicleId =
    normalizeId(
      newVehicleId,
      "newVehicleId"
    );

  const normalizedAssignedById =
    normalizeId(
      assignedById,
      "assignedById"
    );

  const normalizedAssignedByType =
    normalizeAssignedByType(
      assignedByType
    );

  const connection =
    await database.getPool().getConnection();

  try {
    await connection.beginTransaction();

    /*
    |--------------------------------------------------------------------------
    | Lock Active Assignment
    |--------------------------------------------------------------------------
    */

    const assignment =
      await bookingAssignmentRepository
        .findActiveByBookingIdForUpdate(
          normalizedBookingId,
          connection
        );

    if (!assignment) {
      throw createServiceError(
        "Active booking assignment not found",
        404,
        "BOOKING_ASSIGNMENT_NOT_FOUND"
      );
    }

    const assignmentId =
      normalizeId(
        assignment.id,
        "assignmentId"
      );

    const currentVehicleId =
      assignment.vehicle_id
        ? Number(
            assignment.vehicle_id
          )
        : null;

    /*
    |--------------------------------------------------------------------------
    | Prevent Same Vehicle Replacement
    |--------------------------------------------------------------------------
    */

    if (
      currentVehicleId ===
      normalizedNewVehicleId
    ) {
      throw createServiceError(
        "Selected vehicle is already assigned to this booking",
        409,
        "VEHICLE_ALREADY_ASSIGNED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Lock New Vehicle
    |--------------------------------------------------------------------------
    */

    const newVehicle =
      await vehicleRepository
        .findByIdForUpdate(
          normalizedNewVehicleId,
          connection
        );

    if (!newVehicle) {
      throw createServiceError(
        "New vehicle not found",
        404,
        "VEHICLE_NOT_FOUND"
      );
    }

    assertVehicleAssignable({
      vehicle:
        newVehicle,
      vendorId:
        Number(
          assignment.vendor_id
        ),
      requiredVehicleTypeId:
        resolveBookingVehicleTypeId(
          assignment
        )
    });

    /*
    |--------------------------------------------------------------------------
    | Verify Vehicle Belongs to Assigned Vendor
    |--------------------------------------------------------------------------
    */

    if (
      newVehicle.vendor_id &&
      Number(
        newVehicle.vendor_id
      ) !==
        Number(
          assignment.vendor_id
        )
    ) {
      throw createServiceError(
        "Selected vehicle does not belong to the booking vendor",
        403,
        "VEHICLE_VENDOR_MISMATCH"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Verify Vehicle Type
    |--------------------------------------------------------------------------
    */

    const bookingVehicleTypeId =
      resolveBookingVehicleTypeId(
        assignment
      );

    if (
      bookingVehicleTypeId &&
      newVehicle.vehicle_type_id &&
      Number(
        newVehicle.vehicle_type_id
      ) !== bookingVehicleTypeId
    ) {
      throw createServiceError(
        "Selected vehicle type does not match the booking vehicle type",
        409,
        "VEHICLE_TYPE_MISMATCH"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Check New Vehicle Active Assignment
    |--------------------------------------------------------------------------
    */

    const activeVehicleAssignmentCount =
      await bookingAssignmentRepository
        .countActiveByVehicleId(
          normalizedNewVehicleId,
          connection
        );

    if (
      activeVehicleAssignmentCount > 0
    ) {
      throw createServiceError(
        "Selected vehicle already has an active booking assignment",
        409,
        "VEHICLE_ALREADY_ASSIGNED_TO_BOOKING"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Lock Previous Vehicle
    |--------------------------------------------------------------------------
    */

    if (currentVehicleId) {
      await vehicleRepository
        .findByIdForUpdate(
          currentVehicleId,
          connection
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Update Assignment Vehicle
    |--------------------------------------------------------------------------
    */

    const assignmentUpdateResult =
      await bookingAssignmentRepository
        .updateVehicle(
          {
            assignmentId,
            vehicleId:
              normalizedNewVehicleId,
            assignedByType:
              normalizedAssignedByType,
            assignedById:
              normalizedAssignedById
          },
          connection
        );

    const assignmentUpdated =
      assignmentUpdateResult === true ||
      assignmentUpdateResult
        ?.affectedRows === 1 ||
      assignmentUpdateResult
        ?.id;

    if (!assignmentUpdated) {
      throw createServiceError(
        "Booking assignment vehicle could not be updated",
        409,
        "BOOKING_VEHICLE_CHANGE_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Update Booking Vehicle
    |--------------------------------------------------------------------------
    */

    const [
      bookingUpdateResult
    ] =
      await connection.execute(
        `
          UPDATE bookings
          SET
            vehicle_id = ?,
            updated_at = NOW()
          WHERE id = ?
            AND status IN (
              'vendor_accepted',
              'waiting_for_driver',
              'confirmed',
              'driver_on_the_way',
              'driver_arrived'
            )
        `,
        [
          normalizedNewVehicleId,
          normalizedBookingId
        ]
      );

    if (
      bookingUpdateResult
        .affectedRows !== 1
    ) {
      throw createServiceError(
        "Booking vehicle could not be updated",
        409,
        "BOOKING_VEHICLE_UPDATE_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Release Previous Vehicle
    |--------------------------------------------------------------------------
    */

    if (currentVehicleId) {
      const [
        oldVehicleUpdateResult
      ] =
        await connection.execute(
          `
            UPDATE vehicles
            SET
              availability_status =
                'available',
              updated_at = NOW()
            WHERE id = ?
              AND availability_status =
                'busy'
              AND status = 'approved'
          `,
          [
            currentVehicleId
          ]
        );

      if (
        oldVehicleUpdateResult
          .affectedRows !== 1
      ) {
        throw createServiceError(
          "Previous vehicle availability could not be released",
          409,
          "PREVIOUS_VEHICLE_RELEASE_FAILED"
        );
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Mark New Vehicle Busy
    |--------------------------------------------------------------------------
    */

    const newVehicleBusyResult =
      await vehicleRepository
        .markBusy(
          normalizedNewVehicleId,
          connection
        );

    const newVehicleMarkedBusy =
      newVehicleBusyResult === true ||
      newVehicleBusyResult
        ?.affectedRows === 1;

    if (!newVehicleMarkedBusy) {
      throw createServiceError(
        "New vehicle availability could not be updated",
        409,
        "NEW_VEHICLE_BUSY_UPDATE_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Commit Transaction
    |--------------------------------------------------------------------------
    */

    await connection.commit();

    /*
    |--------------------------------------------------------------------------
    | Fetch Updated Assignment
    |--------------------------------------------------------------------------
    */

    const updatedAssignment =
      await bookingAssignmentRepository
        .getDetailsById(
          assignmentId
        );

    return {
      assignment:
        updatedAssignment || {
          ...assignment,
          vehicle_id:
            normalizedNewVehicleId
        },

      booking: {
        id:
          normalizedBookingId
      },

      previousVehicle: {
        id:
          currentVehicleId,
        availabilityStatus:
          currentVehicleId
            ? "available"
            : null
      },

      newVehicle: {
        id:
          normalizedNewVehicleId,
        availabilityStatus:
          "busy"
      },

      changedBy: {
        id:
          normalizedAssignedById,
        type:
          normalizedAssignedByType
      },

      walletDeducted:
        false
    };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      error.rollbackError =
        rollbackError;
    }

    throw error;
  } finally {
    connection.release();
  }
};

/*
|--------------------------------------------------------------------------
| Cancel Assignment
|--------------------------------------------------------------------------
*/

const cancelAssignment = async ({
  bookingId,
  cancelledById,
  cancelledByType = "admin"
}) => {
  const normalizedBookingId =
    normalizeId(
      bookingId,
      "bookingId"
    );

  const normalizedCancelledById =
    normalizeId(
      cancelledById,
      "cancelledById"
    );

  const normalizedCancelledByType =
    normalizeAssignedByType(
      cancelledByType
    );

  const connection =
    await database
      .getPool()
      .getConnection();

  try {
    await connection.beginTransaction();

    /*
    |--------------------------------------------------------------------------
    | Lock Active Assignment
    |--------------------------------------------------------------------------
    */

    const assignment =
      await bookingAssignmentRepository
        .findActiveByBookingIdForUpdate(
          normalizedBookingId,
          connection
        );

    if (!assignment) {
      throw createServiceError(
        "Active booking assignment not found",
        404,
        "BOOKING_ASSIGNMENT_NOT_FOUND"
      );
    }

    const normalizedAssignmentId =
      normalizeId(
        assignment.id,
        "assignmentId"
      );

    const normalizedVendorId =
      normalizeId(
        assignment.vendor_id,
        "vendorId"
      );

    /*
    |--------------------------------------------------------------------------
    | Lock Original Commission Deduction
    |--------------------------------------------------------------------------
    */

    const [deductionRows] =
      await connection.execute(
        `
          SELECT
            id,
            vendor_id,
            booking_id,
            amount,
            balance_before,
            balance_after,
            reference_number
          FROM vendor_wallet_transactions
          WHERE booking_id = ?
            AND vendor_id = ?
            AND transaction_type =
              'commission_deduction'
          ORDER BY id DESC
          LIMIT 1
          FOR UPDATE
        `,
        [
          normalizedBookingId,
          normalizedVendorId
        ]
      );

    const commissionDeduction =
      deductionRows[0] || null;

    if (!commissionDeduction) {
      throw createServiceError(
        "Original booking commission deduction was not found",
        409,
        "COMMISSION_DEDUCTION_NOT_FOUND",
        {
          bookingId:
            normalizedBookingId,
          vendorId:
            normalizedVendorId
        }
      );
    }

    const commissionAmount =
      normalizeMoney(
        commissionDeduction.amount,
        "commissionAmount",
        {
          required: true
        }
      );

    /*
    |--------------------------------------------------------------------------
    | Prevent Duplicate Commission Reversal
    |--------------------------------------------------------------------------
    */

    const [reversalRows] =
      await connection.execute(
        `
          SELECT id
          FROM vendor_wallet_transactions
          WHERE booking_id = ?
            AND vendor_id = ?
            AND transaction_type =
              'commission_reversal'
          LIMIT 1
          FOR UPDATE
        `,
        [
          normalizedBookingId,
          normalizedVendorId
        ]
      );

    if (reversalRows[0]) {
      throw createServiceError(
        "Booking commission has already been reversed",
        409,
        "COMMISSION_ALREADY_REVERSED",
        {
          transactionId:
            Number(
              reversalRows[0].id
            )
        }
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Lock Vendor Wallet
    |--------------------------------------------------------------------------
    */

    const [walletRows] =
      await connection.execute(
        `
          SELECT
            id,
            vendor_id,
            balance,
            total_credit,
            total_debit,
            status
          FROM vendor_wallets
          WHERE vendor_id = ?
          LIMIT 1
          FOR UPDATE
        `,
        [
          normalizedVendorId
        ]
      );

    const wallet =
      walletRows[0] || null;

    if (!wallet) {
      throw createServiceError(
        "Vendor wallet not found",
        404,
        "VENDOR_WALLET_NOT_FOUND"
      );
    }

    if (
      wallet.status ===
      "inactive"
    ) {
      throw createServiceError(
        "Inactive vendor wallet cannot receive a commission reversal",
        409,
        "VENDOR_WALLET_INACTIVE"
      );
    }

    const balanceBefore =
      normalizeMoney(
        wallet.balance,
        "wallet.balance",
        {
          required: true
        }
      );

    const balanceAfter =
      Number(
        (
          balanceBefore +
          commissionAmount
        ).toFixed(2)
      );

    /*
    |--------------------------------------------------------------------------
    | Credit Commission Back to Vendor Wallet
    |--------------------------------------------------------------------------
    */

    const [walletUpdateResult] =
      await connection.execute(
        `
          UPDATE vendor_wallets
          SET
            balance = ?,
            total_credit =
              total_credit + ?,
            updated_at = NOW()
          WHERE id = ?
            AND vendor_id = ?
        `,
        [
          balanceAfter,
          commissionAmount,
          wallet.id,
          normalizedVendorId
        ]
      );

    if (
      walletUpdateResult
        .affectedRows !== 1
    ) {
      throw createServiceError(
        "Vendor wallet commission reversal failed",
        409,
        "COMMISSION_REVERSAL_WALLET_UPDATE_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Create Commission Reversal Transaction
    |--------------------------------------------------------------------------
    */

    const reversalReferenceNumber =
      `BOOKING-COMMISSION-REVERSAL-${normalizedBookingId}-${Date.now()}`;

    const reversalDescription =
      `Commission reversed for cancelled booking ${normalizedBookingId}; original transaction #${commissionDeduction.id}`;

    const [reversalInsertResult] =
      await connection.execute(
        `
          INSERT INTO
            vendor_wallet_transactions
          (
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
          VALUES
          (
            ?,
            ?,
            'commission_reversal',
            ?,
            ?,
            ?,
            'system',
            ?,
            ?,
            NULL,
            ?,
            NOW()
          )
        `,
        [
          normalizedVendorId,
          normalizedBookingId,
          commissionAmount,
          balanceBefore,
          balanceAfter,
          reversalReferenceNumber,
          reversalDescription,
          normalizedCancelledByType ===
          "admin"
            ? normalizedCancelledById
            : null
        ]
      );

    const reversalTransactionId =
      Number(
        reversalInsertResult.insertId
      );

    if (
      !Number.isSafeInteger(
        reversalTransactionId
      ) ||
      reversalTransactionId <= 0
    ) {
      throw createServiceError(
        "Commission reversal transaction could not be created",
        500,
        "COMMISSION_REVERSAL_TRANSACTION_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Cancel Assignment
    |--------------------------------------------------------------------------
    */

    const deactivateResult =
      await bookingAssignmentRepository
        .deactivate(
          {
            assignmentId:
              normalizedAssignmentId,
            status:
              "cancelled"
          },
          connection
        );

    if (
      !deactivateResult ||
      deactivateResult.affectedRows !== 1
    ) {
      throw createServiceError(
        "Booking assignment could not be cancelled",
        409,
        "BOOKING_ASSIGNMENT_CANCEL_FAILED"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Release Driver
    |--------------------------------------------------------------------------
    */

    if (assignment.driver_id) {
      const [driverUpdateResult] =
        await connection.execute(
          `
            UPDATE drivers
            SET
              availability_status =
                'available',
              updated_at = NOW()
            WHERE id = ?
              AND status = 'approved'
              AND availability_status =
                'busy'
          `,
          [
            assignment.driver_id
          ]
        );

      if (
        driverUpdateResult
          .affectedRows !== 1
      ) {
        throw createServiceError(
          "Assigned driver could not be released",
          409,
          "DRIVER_RELEASE_FAILED"
        );
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Release Vehicle
    |--------------------------------------------------------------------------
    */

    if (assignment.vehicle_id) {
      const [vehicleUpdateResult] =
        await connection.execute(
          `
            UPDATE vehicles
            SET
              availability_status =
                'available',
              updated_at = NOW()
            WHERE id = ?
              AND status = 'approved'
              AND availability_status =
                'busy'
          `,
          [
            assignment.vehicle_id
          ]
        );

      if (
        vehicleUpdateResult
          .affectedRows !== 1
      ) {
        throw createServiceError(
          "Assigned vehicle could not be released",
          409,
          "VEHICLE_RELEASE_FAILED"
        );
      }
    }

    /*
    |--------------------------------------------------------------------------
    | Reset Booking Assignment
    |--------------------------------------------------------------------------
    */

    const [bookingUpdateResult] =
      await connection.execute(
        `
          UPDATE bookings
          SET
            driver_id = NULL,
            vehicle_id = NULL,
            status = 'vendor_accepted',
            updated_at = NOW()
          WHERE id = ?
            AND status IN (
              'confirmed',
              'driver_on_the_way',
              'driver_arrived'
            )
        `,
        [
          normalizedBookingId
        ]
      );

    if (
      bookingUpdateResult
        .affectedRows !== 1
    ) {
      throw createServiceError(
        "Booking could not be reset after assignment cancellation",
        409,
        "BOOKING_ASSIGNMENT_RESET_FAILED"
      );
    }

    await connection.commit();

    return {
      success:
        true,

      booking: {
        id:
          normalizedBookingId,
        status:
          "vendor_accepted"
      },

      assignment: {
        id:
          normalizedAssignmentId,
        status:
          "cancelled"
      },

      commissionReversal: {
        originalTransactionId:
          Number(
            commissionDeduction.id
          ),
        reversalTransactionId,
        amount:
          commissionAmount,
        balanceBefore,
        balanceAfter
      },

      driver: {
        id:
          assignment.driver_id
            ? Number(
                assignment.driver_id
              )
            : null,
        availabilityStatus:
          assignment.driver_id
            ? "available"
            : null
      },

      vehicle: {
        id:
          assignment.vehicle_id
            ? Number(
                assignment.vehicle_id
              )
            : null,
        availabilityStatus:
          assignment.vehicle_id
            ? "available"
            : null
      },

      cancelledBy: {
        id:
          normalizedCancelledById,
        type:
          normalizedCancelledByType
      }
    };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      error.rollbackError =
        rollbackError;
    }

    throw error;
  } finally {
    connection.release();
  }
};

/*
|--------------------------------------------------------------------------
| Complete Assignment
|--------------------------------------------------------------------------
*/

const completeAssignment = async ({
  bookingId,
  completedById,
  completedByType = "admin"
}) => {
  const normalizedBookingId =
    normalizeId(
      bookingId,
      "bookingId"
    );

  const normalizedCompletedById =
    normalizeId(
      completedById,
      "completedById"
    );

  const normalizedCompletedByType =
    normalizeAssignedByType(
      completedByType
    );

  const connection =
    await database
      .getPool()
      .getConnection();

  try {
    await connection.beginTransaction();

    const booking =
      await bookingRepository
        .findByIdForUpdate(
          normalizedBookingId,
          connection
        );

    if (!booking) {
      throw createServiceError(
        "Booking not found",
        404,
        "BOOKING_NOT_FOUND"
      );
    }

    const bookingStatus =
      String(
        booking.status || ""
      )
        .trim()
        .toLowerCase();

    if (
      bookingStatus !==
      "ride_started"
    ) {
      throw createServiceError(
        `Booking cannot be completed while its status is ${bookingStatus || "unknown"}`,
        409,
        "BOOKING_NOT_COMPLETABLE",
        {
          bookingStatus,
          requiredStatus:
            "ride_started"
        }
      );
    }

    const assignment =
      await bookingAssignmentRepository
        .findActiveByBookingIdForUpdate(
          normalizedBookingId,
          connection
        );

    if (!assignment) {
      throw createServiceError(
        "Active booking assignment not found",
        404,
        "BOOKING_ASSIGNMENT_NOT_FOUND"
      );
    }

    const normalizedAssignmentId =
      normalizeId(
        assignment.id,
        "assignmentId"
      );

    const assignedDriverId =
      assignment.driver_id
        ? normalizeId(
            assignment.driver_id,
            "driverId"
          )
        : null;

    const assignedVehicleId =
      assignment.vehicle_id
        ? normalizeId(
            assignment.vehicle_id,
            "vehicleId"
          )
        : null;

    const assignmentCompleteResult =
      await bookingAssignmentRepository
        .completeAssignment(
          normalizedAssignmentId,
          connection
        );

    if (
      !assignmentCompleteResult ||
      assignmentCompleteResult
        .affectedRows !== 1
    ) {
      throw createServiceError(
        "Booking assignment could not be completed",
        409,
        "BOOKING_ASSIGNMENT_COMPLETE_FAILED"
      );
    }

    const [
      bookingUpdateResult
    ] =
      await connection.execute(
        `
          UPDATE bookings
          SET
            status = 'ride_completed',
            completed_at =
              COALESCE(
                completed_at,
                NOW()
              ),
            updated_at = NOW()
          WHERE id = ?
            AND status = 'ride_started'
        `,
        [
          normalizedBookingId
        ]
      );

    if (
      bookingUpdateResult
        .affectedRows !== 1
    ) {
      throw createServiceError(
        "Booking could not be marked as completed",
        409,
        "BOOKING_COMPLETE_FAILED"
      );
    }

    if (assignedDriverId) {
      const [
        driverUpdateResult
      ] =
        await connection.execute(
          `
            UPDATE drivers
            SET
              availability_status =
                'available',
              updated_at = NOW()
            WHERE id = ?
              AND status = 'approved'
              AND availability_status =
                'busy'
          `,
          [
            assignedDriverId
          ]
        );

      if (
        driverUpdateResult
          .affectedRows !== 1
      ) {
        throw createServiceError(
          "Driver availability could not be released",
          409,
          "DRIVER_RELEASE_FAILED",
          {
            driverId:
              assignedDriverId
          }
        );
      }
    }

    if (assignedVehicleId) {
      const [
        vehicleUpdateResult
      ] =
        await connection.execute(
          `
            UPDATE vehicles
            SET
              availability_status =
                'available',
              updated_at = NOW()
            WHERE id = ?
              AND status = 'approved'
              AND availability_status =
                'busy'
          `,
          [
            assignedVehicleId
          ]
        );

      if (
        vehicleUpdateResult
          .affectedRows !== 1
      ) {
        throw createServiceError(
          "Vehicle availability could not be released",
          409,
          "VEHICLE_RELEASE_FAILED",
          {
            vehicleId:
              assignedVehicleId
          }
        );
      }
    }

    await connection.commit();

    const completedAssignment =
      await bookingAssignmentRepository
        .getDetailsById(
          normalizedAssignmentId
        );

    return {
      success:
        true,

      assignment:
        completedAssignment || {
          ...assignment,
          status:
            "completed"
        },

      booking: {
        id:
          normalizedBookingId,
        bookingNumber:
          booking.booking_number,
        status:
          "ride_completed"
      },

      driver: {
        id:
          assignedDriverId,
        availabilityStatus:
          assignedDriverId
            ? "available"
            : null
      },

      vehicle: {
        id:
          assignedVehicleId,
        availabilityStatus:
          assignedVehicleId
            ? "available"
            : null
      },

      completedBy: {
        id:
          normalizedCompletedById,
        type:
          normalizedCompletedByType
      }
    };
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      error.rollbackError =
        rollbackError;
    }

    throw error;
  } finally {
    connection.release();
  }
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  assignBooking,
  reassignDriver,
  changeVehicle,
  cancelAssignment,
  completeAssignment,
  getAssignmentById,
  getAssignmentByBookingId
};