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

/*
|--------------------------------------------------------------------------
| Normalize Amount
|--------------------------------------------------------------------------
*/

const normalizeAmount = (
  amount
) => {
  const value = Number(
    amount
  );

  if (
    !Number.isFinite(
      value
    ) ||
    value <= 0
  ) {
    throw new Error(
      "A valid amount is required."
    );
  }

  return Number(
    value.toFixed(2)
  );
};

/*
|--------------------------------------------------------------------------
| Normalize Vendor ID
|--------------------------------------------------------------------------
*/

const normalizeVendorId = (
  vendorId
) => {
  const id = Number(
    vendorId
  );

  if (
    !Number.isInteger(
      id
    ) ||
    id <= 0
  ) {
    throw new Error(
      "A valid vendor ID is required."
    );
  }

  return id;
};

/*
|--------------------------------------------------------------------------
| Create Vendor Wallet
|--------------------------------------------------------------------------
|
| Creates wallet only if it does not already exist.
|
*/

const createVendorWallet =
  async (
    vendorId
  ) => {
    const normalizedVendorId =
      normalizeVendorId(
        vendorId
      );

    const existingWallet =
      await walletRepository.findByVendorId(
        normalizedVendorId
      );

    if (
      existingWallet
    ) {
      return existingWallet;
    }

    return database.transaction(
      async (
        connection
      ) => {
        const wallet =
          await walletRepository.createIfMissing(
            normalizedVendorId,
            connection
          );

        return walletRepository.findByVendorId(
          normalizedVendorId,
          connection
        );
      }
    );
  };

/*
|--------------------------------------------------------------------------
| Get Vendor Wallet
|--------------------------------------------------------------------------
*/

const getVendorWallet =
  async (
    vendorId
  ) => {
    const normalizedVendorId =
      normalizeVendorId(
        vendorId
      );

    let wallet =
      await walletRepository.getDetailsByVendorId(
        normalizedVendorId
      );

    if (
      !wallet
    ) {
      wallet =
        await createVendorWallet(
          normalizedVendorId
        );

      wallet =
        await walletRepository.getDetailsByVendorId(
          normalizedVendorId
        );
    }

    return wallet;
  };

/*
|--------------------------------------------------------------------------
| Get Vendor Wallet Summary
|--------------------------------------------------------------------------
*/

const getVendorWalletSummary =
  async (
    vendorId
  ) => {
    const normalizedVendorId =
      normalizeVendorId(
        vendorId
      );

    let wallet =
      await walletRepository.getSummary(
        normalizedVendorId
      );

    if (
      !wallet
    ) {
      await createVendorWallet(
        normalizedVendorId
      );

      wallet =
        await walletRepository.getSummary(
          normalizedVendorId
        );
    }

    const transactionSummary =
      await walletTransactionRepository.getVendorSummary(
        normalizedVendorId
      );

    return {
      wallet,

      transactions:
        transactionSummary
    };
  };
  /*
|--------------------------------------------------------------------------
| Credit Vendor Wallet
|--------------------------------------------------------------------------
|
| Admin wallet top-up, refund, adjustment ya manual credit ke liye.
|
| Supported transaction types:
|
| - credit
| - refund
| - adjustment
| - commission_reversal
|
*/

const creditWallet = async ({
  vendorId,
  amount,

  transactionType = "credit",
  paymentMethod = "system",

  bookingId = null,
  referenceNumber = null,
  description = null,
  receiptUrl = null,

  createdByAdminId = null
}) => {
  const normalizedVendorId =
    normalizeVendorId(
      vendorId
    );

  const normalizedAmount =
    normalizeAmount(
      amount
    );

  const allowedTransactionTypes =
    new Set([
      "credit",
      "refund",
      "adjustment",
      "commission_reversal"
    ]);

  const allowedPaymentMethods =
    new Set([
      "cash",
      "bank_transfer",
      "easypaisa",
      "jazzcash",
      "cheque",
      "adjustment",
      "system"
    ]);

  if (
    !allowedTransactionTypes.has(
      transactionType
    )
  ) {
    throw new Error(
      "Invalid wallet credit transaction type."
    );
  }

  if (
    !allowedPaymentMethods.has(
      paymentMethod
    )
  ) {
    throw new Error(
      "Invalid payment method."
    );
  }

  return database.transaction(
    async (
      connection
    ) => {
      /*
      |--------------------------------------------------------------------------
      | Ensure Wallet Exists
      |--------------------------------------------------------------------------
      */

      await walletRepository.createIfMissing(
        normalizedVendorId,
        connection
      );

      /*
      |--------------------------------------------------------------------------
      | Lock Wallet
      |--------------------------------------------------------------------------
      */

      const wallet =
        await walletRepository.findByVendorIdForUpdate(
          normalizedVendorId,
          connection
        );

      if (!wallet) {
        throw new Error(
          "Vendor wallet could not be created."
        );
      }

      if (
        wallet.status ===
        "inactive"
      ) {
        throw new Error(
          "Inactive vendor wallet cannot receive transactions."
        );
      }

      const balanceBefore =
        Number(
          wallet.balance || 0
        );

      const balanceAfter =
        Number(
          (
            balanceBefore +
            normalizedAmount
          ).toFixed(2)
        );

      /*
      |--------------------------------------------------------------------------
      | Credit Wallet
      |--------------------------------------------------------------------------
      */

      const creditResult =
        await walletRepository.credit(
          {
            vendorId:
              normalizedVendorId,

            amount:
              normalizedAmount
          },
          connection
        );

      if (
        !creditResult ||
        creditResult.affectedRows !==
          1
      ) {
        throw new Error(
          "Vendor wallet credit failed."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Create Ledger Transaction
      |--------------------------------------------------------------------------
      */

      const walletTransaction =
        await walletTransactionRepository.create(
          {
            vendorId:
              normalizedVendorId,

            bookingId:
              bookingId
                ? Number(
                    bookingId
                  )
                : null,

            transactionType,

            amount:
              normalizedAmount,

            balanceBefore,
            balanceAfter,

            paymentMethod,

            referenceNumber:
              referenceNumber ||
              null,

            description:
              description ||
              "Vendor wallet credited.",

            receiptUrl:
              receiptUrl ||
              null,

            createdByAdminId:
              createdByAdminId
                ? Number(
                    createdByAdminId
                  )
                : null
          },
          connection
        );

      if (
        !walletTransaction
      ) {
        throw new Error(
          "Wallet credit transaction could not be created."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Read Updated Wallet
      |--------------------------------------------------------------------------
      */

      const updatedWallet =
        await walletRepository.findByVendorId(
          normalizedVendorId,
          connection
        );

      return {
        credited: true,

        amount:
          normalizedAmount,

        balanceBefore,
        balanceAfter,

        wallet:
          updatedWallet,

        transaction:
          walletTransaction
      };
    }
  );
};

/*
|--------------------------------------------------------------------------
| Debit Vendor Wallet
|--------------------------------------------------------------------------
|
| Admin/manual debit, adjustment ya penalty ke liye.
|
| Commission deduction driver acceptance flow mein commission.service.js
| handle karegi.
|
| Supported transaction types:
|
| - adjustment
| - penalty
|
*/

const debitWallet = async ({
  vendorId,
  amount,

  transactionType = "adjustment",
  paymentMethod = "system",

  bookingId = null,
  referenceNumber = null,
  description = null,
  receiptUrl = null,

  createdByAdminId = null
}) => {
  const normalizedVendorId =
    normalizeVendorId(
      vendorId
    );

  const normalizedAmount =
    normalizeAmount(
      amount
    );

  const allowedTransactionTypes =
    new Set([
      "adjustment",
      "penalty"
    ]);

  const allowedPaymentMethods =
    new Set([
      "cash",
      "bank_transfer",
      "easypaisa",
      "jazzcash",
      "cheque",
      "adjustment",
      "system"
    ]);

  if (
    !allowedTransactionTypes.has(
      transactionType
    )
  ) {
    throw new Error(
      "Invalid wallet debit transaction type."
    );
  }

  if (
    !allowedPaymentMethods.has(
      paymentMethod
    )
  ) {
    throw new Error(
      "Invalid payment method."
    );
  }

  return database.transaction(
    async (
      connection
    ) => {
      /*
      |--------------------------------------------------------------------------
      | Lock Wallet
      |--------------------------------------------------------------------------
      */

      const wallet =
        await walletRepository.findByVendorIdForUpdate(
          normalizedVendorId,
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
          "Only an active vendor wallet can be debited."
        );
      }

      const balanceBefore =
        Number(
          wallet.balance || 0
        );

      if (
        balanceBefore <
        normalizedAmount
      ) {
        throw new Error(
          "Insufficient wallet balance."
        );
      }

      const balanceAfter =
        Number(
          (
            balanceBefore -
            normalizedAmount
          ).toFixed(2)
        );

      /*
      |--------------------------------------------------------------------------
      | Debit Wallet
      |--------------------------------------------------------------------------
      */

      const debitResult =
        await walletRepository.debitActiveWallet(
          {
            vendorId:
              normalizedVendorId,

            amount:
              normalizedAmount
          },
          connection
        );

      if (
        !debitResult ||
        debitResult.affectedRows !==
          1
      ) {
        throw new Error(
          "Vendor wallet debit failed."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Create Ledger Transaction
      |--------------------------------------------------------------------------
      */

      const walletTransaction =
        await walletTransactionRepository.create(
          {
            vendorId:
              normalizedVendorId,

            bookingId:
              bookingId
                ? Number(
                    bookingId
                  )
                : null,

            transactionType,

            amount:
              normalizedAmount,

            balanceBefore,
            balanceAfter,

            paymentMethod,

            referenceNumber:
              referenceNumber ||
              null,

            description:
              description ||
              "Vendor wallet debited.",

            receiptUrl:
              receiptUrl ||
              null,

            createdByAdminId:
              createdByAdminId
                ? Number(
                    createdByAdminId
                  )
                : null
          },
          connection
        );

      if (
        !walletTransaction
      ) {
        throw new Error(
          "Wallet debit transaction could not be created."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Read Updated Wallet
      |--------------------------------------------------------------------------
      */

      const updatedWallet =
        await walletRepository.findByVendorId(
          normalizedVendorId,
          connection
        );

      return {
        debited: true,

        amount:
          normalizedAmount,

        balanceBefore,
        balanceAfter,

        wallet:
          updatedWallet,

        transaction:
          walletTransaction
      };
    }
  );
};
/*
|--------------------------------------------------------------------------
| Change Wallet Status
|--------------------------------------------------------------------------
|
| Supported Status:
|
| active
| blocked
| inactive
|
*/

const changeWalletStatus = async ({
  vendorId,
  status
}) => {
  const normalizedVendorId =
    normalizeVendorId(
      vendorId
    );

  const allowedStatuses =
    new Set([
      "active",
      "blocked",
      "inactive"
    ]);

  if (
    !allowedStatuses.has(
      status
    )
  ) {
    throw new Error(
      "Invalid wallet status."
    );
  }

  let result;

  switch (status) {
    case "active":
      result =
        await walletRepository.activate(
          normalizedVendorId
        );
      break;

    case "blocked":
      result =
        await walletRepository.block(
          normalizedVendorId
        );
      break;

    case "inactive":
      result =
        await walletRepository.deactivate(
          normalizedVendorId
        );
      break;
  }

  if (
    !result ||
    result.affectedRows !== 1
  ) {
    throw new Error(
      "Unable to update vendor wallet status."
    );
  }

  return walletRepository.getDetailsByVendorId(
    normalizedVendorId
  );
};

/*
|--------------------------------------------------------------------------
| List Wallets
|--------------------------------------------------------------------------
*/

const listWallets = async ({
  page = 1,
  limit = 20,
  search = null,
  status = null
} = {}) => {
  page =
    Number(page) || 1;

  limit =
    Number(limit) || 20;

  if (page < 1) {
    page = 1;
  }

  if (limit < 1) {
    limit = 20;
  }

  const offset =
    (page - 1) * limit;

  const [
    wallets,
    total
  ] = await Promise.all([
    walletRepository.list(
      {
        search,
        status,
        limit,
        offset
      }
    ),

    walletRepository.count(
      {
        search,
        status
      }
    )
  ]);

  return {
    data: wallets,

    pagination: {
      page,
      limit,

      total,

      totalPages:
        Math.ceil(
          total / limit
        )
    }
  };
};

/*
|--------------------------------------------------------------------------
| Wallet Statistics
|--------------------------------------------------------------------------
*/

const getWalletStatistics =
  async () => {
    const [
      statistics,
      globalSummary
    ] = await Promise.all([
      walletRepository.getGlobalStatistics(),

      walletTransactionRepository.getGlobalSummary()
    ]);

    return {
      wallets:
        statistics,

      transactions:
        globalSummary
    };
  };

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  createVendorWallet,

  getVendorWallet,

  getVendorWalletSummary,

  creditWallet,

  debitWallet,

  changeWalletStatus,

  listWallets,

  getWalletStatistics
};