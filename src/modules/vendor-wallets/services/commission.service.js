"use strict";

const database = require(
  "../../../config/database"
);

const walletRepository = require(
  "../repositories/wallet.repository"
);

const walletTransactionRepository = require(
  "../repositories/walletTransaction.repository"
);

const commissionRuleRepository = require(
  "../repositories/commissionRule.repository"
);

const bookingRepository = require(
  "../../bookings/repositories/booking.repository"
);

/*
|--------------------------------------------------------------------------
| Calculate Commission
|--------------------------------------------------------------------------
|
| Supports:
| - percentage
| - fixed
|
*/

const calculateCommission = ({
  fare,
  commissionType,
  commissionValue
}) => {
  const normalizedFare =
    Number(fare || 0);

  const normalizedValue =
    Number(
      commissionValue || 0
    );

  let commissionAmount = 0;

  switch (
    commissionType
  ) {
    case "percentage":
      commissionAmount =
        (
          normalizedFare *
          normalizedValue
        ) / 100;
      break;

    case "fixed":
      commissionAmount =
        normalizedValue;
      break;

    default:
      commissionAmount = 0;
  }

  commissionAmount =
    Number(
      commissionAmount.toFixed(
        2
      )
    );

  return {
    commissionType,

    commissionValue:
      normalizedValue,

    commissionAmount
  };
};

/*
|--------------------------------------------------------------------------
| Get Applicable Commission Rule
|--------------------------------------------------------------------------
*/

const getApplicableCommissionRule =
  async ({
    vendorId,
    serviceId,
    vehicleTypeId
  }) => {
    const rule =
      await commissionRuleRepository.findApplicableRule(
        {
          vendorId,
          serviceId,
          vehicleTypeId
        }
      );

    if (!rule) {
      return null;
    }

    return rule;
  };

/*
|--------------------------------------------------------------------------
| Validate Wallet
|--------------------------------------------------------------------------
*/

const validateWalletBalance =
  async ({
    vendorId,
    requiredAmount,
    connection
  }) => {
    const wallet =
      await walletRepository.findByVendorIdForUpdate(
        vendorId,
        connection
      );

    if (!wallet) {
      throw new Error(
        "Vendor wallet not found."
      );
    }

    if (
      wallet.status !==
      "active"
    ) {
      throw new Error(
        "Vendor wallet is not active."
      );
    }

    if (
      Number(
        wallet.balance
      ) <
      Number(
        requiredAmount
      )
    ) {
      throw new Error(
        "Insufficient wallet balance."
      );
    }

    return wallet;
  };

/*
|--------------------------------------------------------------------------
| Get Booking Commission
|--------------------------------------------------------------------------
|
| Returns:
|
| {
|   rule,
|   commissionType,
|   commissionValue,
|   commissionAmount
| }
|
*/

const getBookingCommission =
  async ({
    vendorId,
    serviceId,
    vehicleTypeId,
    fare
  }) => {
    const rule =
      await getApplicableCommissionRule(
        {
          vendorId,
          serviceId,
          vehicleTypeId
        }
      );

    /*
    |--------------------------------------------------------------------------
    | No Rule
    |--------------------------------------------------------------------------
    */

    if (!rule) {
      return {
        rule: null,

        commissionType:
          null,

        commissionValue:
          0,

        commissionAmount:
          0
      };
    }

    const commission =
      calculateCommission(
        {
          fare,

          commissionType:
            rule.commission_type,

          commissionValue:
            rule.commission_value
        }
      );

    return {
      rule,

      ...commission
    };
  };
  /*
|--------------------------------------------------------------------------
| Deduct Commission and Confirm Assignment
|--------------------------------------------------------------------------
|
| Required input:
|
| {
|   bookingId,
|   vendorId,
|   driverId,
|   vehicleId
| }
|
| Flow:
|
| 1. Lock booking
| 2. Validate booking assignment state
| 3. Find applicable commission rule
| 4. Calculate commission
| 5. Check duplicate deduction
| 6. Lock vendor wallet
| 7. Validate wallet status and balance
| 8. Deduct commission
| 9. Create wallet ledger transaction
| 10. Confirm driver and vehicle assignment
| 11. Commit transaction
|
*/

const deductCommission = async ({
  bookingId,
  vendorId,
  driverId,
  vehicleId
}) => {
  const normalizedBookingId =
    Number(bookingId);

  const normalizedVendorId =
    Number(vendorId);

  const normalizedDriverId =
    Number(driverId);

  const normalizedVehicleId =
    Number(vehicleId);

  /*
  |--------------------------------------------------------------------------
  | Input Validation
  |--------------------------------------------------------------------------
  */

  if (
    !Number.isInteger(
      normalizedBookingId
    ) ||
    normalizedBookingId <= 0
  ) {
    throw new Error(
      "A valid booking ID is required."
    );
  }

  if (
    !Number.isInteger(
      normalizedVendorId
    ) ||
    normalizedVendorId <= 0
  ) {
    throw new Error(
      "A valid vendor ID is required."
    );
  }

  if (
    !Number.isInteger(
      normalizedDriverId
    ) ||
    normalizedDriverId <= 0
  ) {
    throw new Error(
      "A valid driver ID is required."
    );
  }

  if (
    !Number.isInteger(
      normalizedVehicleId
    ) ||
    normalizedVehicleId <= 0
  ) {
    throw new Error(
      "A valid vehicle ID is required."
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Atomic Database Transaction
  |--------------------------------------------------------------------------
  */

  return database.transaction(
    async (
      connection
    ) => {
      /*
      |--------------------------------------------------------------------------
      | Lock Booking
      |--------------------------------------------------------------------------
      */

      const booking =
        await bookingRepository
          .findByIdForUpdate(
            normalizedBookingId,
            connection
          );

      if (!booking) {
        throw new Error(
          "Booking not found."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Validate Vendor
      |--------------------------------------------------------------------------
      */

      if (
        Number(
          booking.vendor_id
        ) !==
        normalizedVendorId
      ) {
        throw new Error(
          "This booking is not assigned to the specified vendor."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Already Confirmed Assignment
      |--------------------------------------------------------------------------
      |
      | Retry request mein same driver aur vehicle already assigned hon to
      | existing result safely return karenge.
      |
      */

      if (
        booking.status ===
          "confirmed" &&
        Number(
          booking.driver_id
        ) ===
          normalizedDriverId &&
        Number(
          booking.vehicle_id
        ) ===
          normalizedVehicleId
      ) {
        const existingTransaction =
          await walletTransactionRepository
            .findCommissionDeductionByBookingId(
              normalizedBookingId,
              connection
            );

        const existingWallet =
          await walletRepository
            .findByVendorId(
              normalizedVendorId,
              connection
            );

        return {
          confirmed: true,
          deducted: false,
          alreadyConfirmed: true,
          alreadyDeducted:
            Boolean(
              existingTransaction
            ),
          zeroCommission:
            Number(
              booking.commission_amount ||
                0
            ) <= 0,

          booking:
            await bookingRepository
              .findById(
                normalizedBookingId,
                connection
              ),

          wallet:
            existingWallet,

          transaction:
            existingTransaction,

          commission: {
            type:
              booking.commission_type ||
              null,

            value:
              booking.commission_percentage !==
                null &&
              booking.commission_percentage !==
                undefined
                ? Number(
                    booking
                      .commission_percentage
                  )
                : 0,

            amount:
              Number(
                booking.commission_amount ||
                  0
              ),

            rule: null
          }
        };
      }

      /*
      |--------------------------------------------------------------------------
      | Validate Booking Status
      |--------------------------------------------------------------------------
      */

      const allowedStatuses =
        new Set([
          "vendor_accepted",
          "waiting_for_driver"
        ]);

      if (
        !allowedStatuses.has(
          booking.status
        )
      ) {
        throw new Error(
          `Booking cannot be confirmed from status "${booking.status}".`
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Validate Existing Assignment
      |--------------------------------------------------------------------------
      */

      if (
        booking.driver_id !==
          null ||
        booking.vehicle_id !==
          null
      ) {
        throw new Error(
          "Booking already has a driver or vehicle assigned."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Resolve Booking Fare
      |--------------------------------------------------------------------------
      */

      const bookingFare =
        Number(
          booking.final_fare ??
            booking.user_offered_fare ??
            0
        );

      if (
        !Number.isFinite(
          bookingFare
        ) ||
        bookingFare < 0
      ) {
        throw new Error(
          "Booking fare is invalid."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Find Applicable Commission Rule
      |--------------------------------------------------------------------------
      */

      const rule =
        await commissionRuleRepository
          .findApplicableRule(
            {
              vendorId:
                normalizedVendorId,

              serviceId:
                booking.service_id,

              vehicleTypeId:
                booking.vehicle_type_id
            },
            connection
          );

      /*
      |--------------------------------------------------------------------------
      | Calculate Commission
      |--------------------------------------------------------------------------
      */

      let commissionType =
        null;

      let commissionValue =
        0;

      let commissionAmount =
        0;

      if (rule) {
        const calculatedCommission =
          calculateCommission({
            fare:
              bookingFare,

            commissionType:
              rule.commission_type,

            commissionValue:
              rule.commission_value
          });

        commissionType =
          calculatedCommission
            .commissionType;

        commissionValue =
          calculatedCommission
            .commissionValue;

        commissionAmount =
          calculatedCommission
            .commissionAmount;
      }

      const commissionPercentage =
        commissionType ===
        "percentage"
          ? commissionValue
          : null;

      /*
      |--------------------------------------------------------------------------
      | Check Existing Commission Deduction
      |--------------------------------------------------------------------------
      */

      const existingTransaction =
        await walletTransactionRepository
          .findCommissionDeductionByBookingId(
            normalizedBookingId,
            connection
          );

      /*
      |--------------------------------------------------------------------------
      | Duplicate Deduction Protection
      |--------------------------------------------------------------------------
      |
      | Ledger entry exists but booking abhi confirmed nahi hai to wallet dobara
      | deduct nahi hoga. Existing transaction amount booking mein save hoga.
      |
      */

      if (
        existingTransaction
      ) {
        const existingCommissionAmount =
          Number(
            existingTransaction.amount ||
              0
          );

        const assignmentResult =
          await bookingRepository
            .confirmAssignment(
              {
                bookingId:
                  normalizedBookingId,

                vendorId:
                  normalizedVendorId,

                driverId:
                  normalizedDriverId,

                vehicleId:
                  normalizedVehicleId,

                commissionType,

                commissionPercentage,

                commissionAmount:
                  existingCommissionAmount
              },
              connection
            );

        if (
          !assignmentResult ||
          assignmentResult.affectedRows !==
            1
        ) {
          throw new Error(
            "Booking assignment could not be confirmed."
          );
        }

        const updatedBooking =
          await bookingRepository
            .findById(
              normalizedBookingId,
              connection
            );

        const existingWallet =
          await walletRepository
            .findByVendorId(
              normalizedVendorId,
              connection
            );

        return {
          confirmed: true,
          deducted: false,
          alreadyConfirmed: false,
          alreadyDeducted: true,
          zeroCommission:
            existingCommissionAmount <=
            0,

          booking:
            updatedBooking,

          wallet:
            existingWallet,

          transaction:
            existingTransaction,

          commission: {
            type:
              commissionType,

            value:
              commissionValue,

            amount:
              existingCommissionAmount,

            rule
          }
        };
      }

      /*
      |--------------------------------------------------------------------------
      | Zero Commission
      |--------------------------------------------------------------------------
      |
      | Rule na ho ya commission zero ho to wallet transaction create nahi hogi.
      | Booking assignment phir bhi confirm hogi.
      |
      */

      if (
        commissionAmount <= 0
      ) {
        const assignmentResult =
          await bookingRepository
            .confirmAssignment(
              {
                bookingId:
                  normalizedBookingId,

                vendorId:
                  normalizedVendorId,

                driverId:
                  normalizedDriverId,

                vehicleId:
                  normalizedVehicleId,

                commissionType,

                commissionPercentage,

                commissionAmount: 0
              },
              connection
            );

        if (
          !assignmentResult ||
          assignmentResult.affectedRows !==
            1
        ) {
          throw new Error(
            "Booking assignment could not be confirmed."
          );
        }

        const updatedBooking =
          await bookingRepository
            .findById(
              normalizedBookingId,
              connection
            );

        return {
          confirmed: true,
          deducted: false,
          alreadyConfirmed: false,
          alreadyDeducted: false,
          zeroCommission: true,

          booking:
            updatedBooking,

          wallet: null,
          transaction: null,

          commission: {
            type:
              commissionType,

            value:
              commissionValue,

            amount: 0,

            rule
          }
        };
      }

      /*
      |--------------------------------------------------------------------------
      | Lock and Validate Vendor Wallet
      |--------------------------------------------------------------------------
      */

      const wallet =
        await validateWalletBalance({
          vendorId:
            normalizedVendorId,

          requiredAmount:
            commissionAmount,

          connection
        });

      const balanceBefore =
        Number(
          wallet.balance
        );

      const balanceAfter =
        Number(
          (
            balanceBefore -
            commissionAmount
          ).toFixed(2)
        );

      /*
      |--------------------------------------------------------------------------
      | Debit Active Wallet
      |--------------------------------------------------------------------------
      */

      const debitResult =
        await walletRepository
          .debitActiveWallet(
            {
              vendorId:
                normalizedVendorId,

              amount:
                commissionAmount
            },
            connection
          );

      if (
        !debitResult ||
        debitResult.affectedRows !==
          1
      ) {
        throw new Error(
          "Commission deduction failed."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Create Commission Deduction Ledger Entry
      |--------------------------------------------------------------------------
      */

      const walletTransaction =
        await walletTransactionRepository
          .create(
            {
              vendorId:
                normalizedVendorId,

              bookingId:
                normalizedBookingId,

              transactionType:
                "commission_deduction",

              amount:
                commissionAmount,

              balanceBefore,
              balanceAfter,

              paymentMethod:
                "system",

              referenceNumber:
                `BOOKING-${normalizedBookingId}`,

              description:
                rule
                  ? `Commission deducted for booking ${booking.booking_number} using commission rule #${rule.id}.`
                  : `Commission deducted for booking ${booking.booking_number}.`,

              receiptUrl:
                null,

              createdByAdminId:
                null
            },
            connection
          );

      if (
        !walletTransaction
      ) {
        throw new Error(
          "Commission transaction could not be created."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Confirm Booking Assignment
      |--------------------------------------------------------------------------
      |
      | Ye wallet debit aur transaction insert ke same database transaction
      | ke andar execute ho raha hai.
      |
      */

      const assignmentResult =
        await bookingRepository
          .confirmAssignment(
            {
              bookingId:
                normalizedBookingId,

              vendorId:
                normalizedVendorId,

              driverId:
                normalizedDriverId,

              vehicleId:
                normalizedVehicleId,

              commissionType,

              commissionPercentage,

              commissionAmount
            },
            connection
          );

      if (
        !assignmentResult ||
        assignmentResult.affectedRows !==
          1
      ) {
        throw new Error(
          "Booking assignment could not be confirmed."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Read Updated Records
      |--------------------------------------------------------------------------
      */

      const [
        updatedBooking,
        updatedWallet
      ] = await Promise.all([
        bookingRepository.findById(
          normalizedBookingId,
          connection
        ),

        walletRepository.findByVendorId(
          normalizedVendorId,
          connection
        )
      ]);

      /*
      |--------------------------------------------------------------------------
      | Success
      |--------------------------------------------------------------------------
      */

      return {
        confirmed: true,
        deducted: true,
        alreadyConfirmed: false,
        alreadyDeducted: false,
        zeroCommission: false,

        booking:
          updatedBooking,

        wallet:
          updatedWallet,

        transaction:
          walletTransaction,

        commission: {
          type:
            commissionType,

          value:
            commissionValue,

          amount:
            commissionAmount,

          rule
        }
      };
    }
  );
};

/*
|--------------------------------------------------------------------------
| Reverse Commission
|--------------------------------------------------------------------------
|
| The current database transaction_type enum does not contain
| "commission_reversal". A commission reversal is therefore recorded as
| transaction_type "refund" with payment_method "system".
|
*/
const reverseCommission = async ({
  bookingId,
  vendorId = null,
  reason = null,
  createdByAdminId = null,
  adminId = null
}) => {
  const normalizedBookingId = Number(bookingId);
  const normalizedVendorId =
    vendorId === null || vendorId === undefined || vendorId === ""
      ? null
      : Number(vendorId);
  const normalizedAdminId = Number(createdByAdminId ?? adminId ?? 0) || null;

  if (!Number.isInteger(normalizedBookingId) || normalizedBookingId <= 0) {
    throw new Error("A valid booking ID is required.");
  }

  if (
    normalizedVendorId !== null &&
    (!Number.isInteger(normalizedVendorId) || normalizedVendorId <= 0)
  ) {
    throw new Error("A valid vendor ID is required.");
  }

  return database.transaction(async (connection) => {
    const booking = await bookingRepository.findByIdForUpdate(
      normalizedBookingId,
      connection
    );

    if (!booking) {
      throw new Error("Booking not found.");
    }

    const resolvedVendorId = Number(booking.vendor_id || normalizedVendorId);

    if (!Number.isInteger(resolvedVendorId) || resolvedVendorId <= 0) {
      throw new Error("Booking does not have a valid vendor.");
    }

    if (
      normalizedVendorId !== null &&
      resolvedVendorId !== normalizedVendorId
    ) {
      throw new Error("This booking is not assigned to the specified vendor.");
    }

    const deduction =
      await walletTransactionRepository.findCommissionDeductionByBookingId(
        normalizedBookingId,
        connection
      );

    if (!deduction) {
      return {
        reversed: false,
        alreadyReversed: false,
        noDeduction: true,
        booking,
        wallet: await walletRepository.findByVendorId(
          resolvedVendorId,
          connection
        ),
        transaction: null,
        originalTransaction: null
      };
    }

    const [existingRefundRows] = await connection.execute(
      `
        SELECT *
        FROM vendor_wallet_transactions
        WHERE booking_id = ?
          AND vendor_id = ?
          AND transaction_type = 'refund'
          AND payment_method = 'system'
          AND reference_number LIKE ?
        ORDER BY id ASC
        LIMIT 1
        FOR UPDATE
      `,
      [
        normalizedBookingId,
        resolvedVendorId,
        `COMMISSION-REVERSAL-${normalizedBookingId}-%`
      ]
    );

    const existingRefund = existingRefundRows[0] || null;

    if (existingRefund) {
      return {
        reversed: true,
        alreadyReversed: true,
        noDeduction: false,
        booking,
        wallet: await walletRepository.findByVendorId(
          resolvedVendorId,
          connection
        ),
        transaction: existingRefund,
        originalTransaction: deduction
      };
    }

    const wallet = await walletRepository.findByVendorIdForUpdate(
      resolvedVendorId,
      connection
    );

    if (!wallet) {
      throw new Error("Vendor wallet not found.");
    }

    if (wallet.status !== "active") {
      throw new Error("Vendor wallet is not active.");
    }

    const reversalAmount = Number(deduction.amount || 0);

    if (!Number.isFinite(reversalAmount) || reversalAmount <= 0) {
      throw new Error("Commission deduction amount is invalid.");
    }

    const balanceBefore = Number(wallet.balance || 0);
    const balanceAfter = Number((balanceBefore + reversalAmount).toFixed(2));

    const creditResult = await walletRepository.creditActiveWallet(
      {
        vendorId: resolvedVendorId,
        amount: reversalAmount
      },
      connection
    );

    if (!creditResult || creditResult.affectedRows !== 1) {
      throw new Error("Commission reversal wallet credit failed.");
    }

    const transaction = await walletTransactionRepository.create(
      {
        vendorId: resolvedVendorId,
        bookingId: normalizedBookingId,
        transactionType: "refund",
        amount: reversalAmount,
        balanceBefore,
        balanceAfter,
        paymentMethod: "system",
        referenceNumber:
          `COMMISSION-REVERSAL-${normalizedBookingId}-${Date.now()}`,
        description:
          reason ||
          `Commission reversed for booking ${booking.booking_number || normalizedBookingId}.`,
        receiptUrl: null,
        createdByAdminId: normalizedAdminId
      },
      connection
    );

    if (!transaction) {
      throw new Error("Commission reversal transaction could not be created.");
    }

    const updatedWallet = await walletRepository.findByVendorId(
      resolvedVendorId,
      connection
    );

    return {
      reversed: true,
      alreadyReversed: false,
      noDeduction: false,
      booking,
      wallet: updatedWallet,
      transaction,
      originalTransaction: deduction,
      amount: reversalAmount
    };
  });
};

/*
|--------------------------------------------------------------------------
| Refund Wallet Amount
|--------------------------------------------------------------------------
*/
const refundCommission = async ({
  vendorId,
  bookingId = null,
  amount,
  reason = null,
  referenceNumber = null,
  createdByAdminId = null,
  adminId = null
}) => {
  const normalizedVendorId = Number(vendorId);
  const normalizedBookingId =
    bookingId === null || bookingId === undefined || bookingId === ""
      ? null
      : Number(bookingId);
  const normalizedAmount = Number(amount);
  const normalizedAdminId = Number(createdByAdminId ?? adminId ?? 0) || null;

  if (!Number.isInteger(normalizedVendorId) || normalizedVendorId <= 0) {
    throw new Error("A valid vendor ID is required.");
  }

  if (
    normalizedBookingId !== null &&
    (!Number.isInteger(normalizedBookingId) || normalizedBookingId <= 0)
  ) {
    throw new Error("A valid booking ID is required.");
  }

  if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
    throw new Error("Refund amount must be greater than zero.");
  }

  return database.transaction(async (connection) => {
    if (normalizedBookingId !== null) {
      const booking = await bookingRepository.findByIdForUpdate(
        normalizedBookingId,
        connection
      );

      if (!booking) {
        throw new Error("Booking not found.");
      }

      if (
        booking.vendor_id !== null &&
        Number(booking.vendor_id) !== normalizedVendorId
      ) {
        throw new Error("This booking is not assigned to the specified vendor.");
      }
    }

    const wallet = await walletRepository.findByVendorIdForUpdate(
      normalizedVendorId,
      connection
    );

    if (!wallet) {
      throw new Error("Vendor wallet not found.");
    }

    if (wallet.status !== "active") {
      throw new Error("Vendor wallet is not active.");
    }

    const balanceBefore = Number(wallet.balance || 0);
    const balanceAfter = Number((balanceBefore + normalizedAmount).toFixed(2));

    const creditResult = await walletRepository.creditActiveWallet(
      {
        vendorId: normalizedVendorId,
        amount: normalizedAmount
      },
      connection
    );

    if (!creditResult || creditResult.affectedRows !== 1) {
      throw new Error("Wallet refund failed.");
    }

    const transaction = await walletTransactionRepository.create(
      {
        vendorId: normalizedVendorId,
        bookingId: normalizedBookingId,
        transactionType: "refund",
        amount: normalizedAmount,
        balanceBefore,
        balanceAfter,
        paymentMethod: "system",
        referenceNumber:
          referenceNumber || `REFUND-${normalizedVendorId}-${Date.now()}`,
        description: reason || "Wallet refund processed by admin.",
        receiptUrl: null,
        createdByAdminId: normalizedAdminId
      },
      connection
    );

    if (!transaction) {
      throw new Error("Refund transaction could not be created.");
    }

    return {
      refunded: true,
      amount: normalizedAmount,
      wallet: await walletRepository.findByVendorId(
        normalizedVendorId,
        connection
      ),
      transaction
    };
  });
};

/*
|--------------------------------------------------------------------------
| Adjust Wallet
|--------------------------------------------------------------------------
|
| direction: "credit" or "debit"
|
*/
const adjustWallet = async ({
  vendorId,
  amount,
  direction = null,
  adjustmentType = null,
  type = null,
  reason = null,
  referenceNumber = null,
  bookingId = null,
  createdByAdminId = null,
  adminId = null
}) => {
  const normalizedVendorId = Number(vendorId);
  const normalizedAmount = Number(amount);
  const normalizedDirection = String(
    direction || adjustmentType || type || ""
  ).toLowerCase();
  const normalizedBookingId =
    bookingId === null || bookingId === undefined || bookingId === ""
      ? null
      : Number(bookingId);
  const normalizedAdminId = Number(createdByAdminId ?? adminId ?? 0) || null;

  if (!Number.isInteger(normalizedVendorId) || normalizedVendorId <= 0) {
    throw new Error("A valid vendor ID is required.");
  }

  if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
    throw new Error("Adjustment amount must be greater than zero.");
  }

  if (!["credit", "debit"].includes(normalizedDirection)) {
    throw new Error('Adjustment direction must be either "credit" or "debit".');
  }

  if (
    normalizedBookingId !== null &&
    (!Number.isInteger(normalizedBookingId) || normalizedBookingId <= 0)
  ) {
    throw new Error("A valid booking ID is required.");
  }

  return database.transaction(async (connection) => {
    const wallet = await walletRepository.findByVendorIdForUpdate(
      normalizedVendorId,
      connection
    );

    if (!wallet) {
      throw new Error("Vendor wallet not found.");
    }

    if (wallet.status !== "active") {
      throw new Error("Vendor wallet is not active.");
    }

    const balanceBefore = Number(wallet.balance || 0);

    if (
      normalizedDirection === "debit" &&
      balanceBefore < normalizedAmount
    ) {
      throw new Error("Insufficient wallet balance for debit adjustment.");
    }

    const balanceAfter = Number(
      (
        normalizedDirection === "credit"
          ? balanceBefore + normalizedAmount
          : balanceBefore - normalizedAmount
      ).toFixed(2)
    );

    const updateResult =
      normalizedDirection === "credit"
        ? await walletRepository.creditActiveWallet(
            {
              vendorId: normalizedVendorId,
              amount: normalizedAmount
            },
            connection
          )
        : await walletRepository.debitActiveWallet(
            {
              vendorId: normalizedVendorId,
              amount: normalizedAmount
            },
            connection
          );

    if (!updateResult || updateResult.affectedRows !== 1) {
      throw new Error("Wallet adjustment failed.");
    }

    const transaction = await walletTransactionRepository.create(
      {
        vendorId: normalizedVendorId,
        bookingId: normalizedBookingId,
        transactionType: "adjustment",
        amount: normalizedAmount,
        balanceBefore,
        balanceAfter,
        paymentMethod: "adjustment",
        referenceNumber:
          referenceNumber ||
          `ADJUSTMENT-${normalizedVendorId}-${Date.now()}`,
        description:
          `${normalizedDirection.toUpperCase()} adjustment: ${
            reason || "Manual wallet adjustment by admin."
          }`,
        receiptUrl: null,
        createdByAdminId: normalizedAdminId
      },
      connection
    );

    if (!transaction) {
      throw new Error("Adjustment transaction could not be created.");
    }

    return {
      adjusted: true,
      direction: normalizedDirection,
      amount: normalizedAmount,
      wallet: await walletRepository.findByVendorId(
        normalizedVendorId,
        connection
      ),
      transaction
    };
  });
};

module.exports = {
  calculateCommission,
  getApplicableCommissionRule,
  validateWalletBalance,
  getBookingCommission,
  deductCommission,
  reverseCommission,
  refundCommission,
  adjustWallet
};

