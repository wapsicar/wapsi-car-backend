"use strict";

const walletService = require(
  "../services/wallet.service"
);

/*
|--------------------------------------------------------------------------
| Resolve Authenticated Admin ID
|--------------------------------------------------------------------------
*/

const resolveAdminId = (
  req
) =>
  req.user?.id ??
  req.user?.adminId ??
  req.user?.userId;

/*
|--------------------------------------------------------------------------
| Create Vendor Wallet
|--------------------------------------------------------------------------
*/

const createVendorWallet = async (
  req,
  res,
  next
) => {
  try {
    const vendorId =
      req.params.vendorId ??
      req.body.vendorId;

    const wallet =
      await walletService
        .createVendorWallet(
          vendorId
        );

    return res.status(201).json({
      success: true,
      message:
        "Vendor wallet created successfully",
      data: {
        wallet
      }
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Get Vendor Wallet
|--------------------------------------------------------------------------
*/

const getVendorWallet = async (
  req,
  res,
  next
) => {
  try {
    const wallet =
      await walletService
        .getVendorWallet(
          req.params.vendorId
        );

    return res.status(200).json({
      success: true,
      message:
        "Vendor wallet fetched successfully",
      data: {
        wallet
      }
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Get Vendor Wallet Summary
|--------------------------------------------------------------------------
*/

const getVendorWalletSummary =
  async (
    req,
    res,
    next
  ) => {
    try {
      const summary =
        await walletService
          .getVendorWalletSummary(
            req.params.vendorId
          );

      return res.status(200).json({
        success: true,
        message:
          "Vendor wallet summary fetched successfully",
        data:
          summary
      });
    } catch (error) {
      return next(
        error
      );
    }
  };

/*
|--------------------------------------------------------------------------
| Credit Vendor Wallet
|--------------------------------------------------------------------------
*/

const creditWallet = async (
  req,
  res,
  next
) => {
  try {
    const vendorId =
      req.params.vendorId ??
      req.body.vendorId;

    const result =
      await walletService
        .creditWallet({
          vendorId,

          amount:
            req.body.amount,

          transactionType:
            req.body.transactionType,

          paymentMethod:
            req.body.paymentMethod,

          bookingId:
            req.body.bookingId,

          referenceNumber:
            req.body.referenceNumber,

          description:
            req.body.description,

          receiptUrl:
            req.body.receiptUrl,

          createdByAdminId:
            resolveAdminId(
              req
            )
        });

    return res.status(201).json({
      success: true,
      message:
        "Vendor wallet credited successfully",
      data:
        result
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Debit Vendor Wallet
|--------------------------------------------------------------------------
*/

const debitWallet = async (
  req,
  res,
  next
) => {
  try {
    const vendorId =
      req.params.vendorId ??
      req.body.vendorId;

    const result =
      await walletService
        .debitWallet({
          vendorId,

          amount:
            req.body.amount,

          transactionType:
            req.body.transactionType,

          paymentMethod:
            req.body.paymentMethod,

          bookingId:
            req.body.bookingId,

          referenceNumber:
            req.body.referenceNumber,

          description:
            req.body.description,

          receiptUrl:
            req.body.receiptUrl,

          createdByAdminId:
            resolveAdminId(
              req
            )
        });

    return res.status(201).json({
      success: true,
      message:
        "Vendor wallet debited successfully",
      data:
        result
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Change Vendor Wallet Status
|--------------------------------------------------------------------------
*/

const changeWalletStatus =
  async (
    req,
    res,
    next
  ) => {
    try {
      const wallet =
        await walletService
          .changeWalletStatus({
            vendorId:
              req.params.vendorId,

            status:
              req.body.status
          });

      return res.status(200).json({
        success: true,
        message:
          "Vendor wallet status updated successfully",
        data: {
          wallet
        }
      });
    } catch (error) {
      return next(
        error
      );
    }
  };

/*
|--------------------------------------------------------------------------
| Activate Vendor Wallet
|--------------------------------------------------------------------------
*/

const activateWallet = async (
  req,
  res,
  next
) => {
  try {
    const wallet =
      await walletService
        .changeWalletStatus({
          vendorId:
            req.params.vendorId,

          status:
            "active"
        });

    return res.status(200).json({
      success: true,
      message:
        "Vendor wallet activated successfully",
      data: {
        wallet
      }
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Block Vendor Wallet
|--------------------------------------------------------------------------
*/

const blockWallet = async (
  req,
  res,
  next
) => {
  try {
    const wallet =
      await walletService
        .changeWalletStatus({
          vendorId:
            req.params.vendorId,

          status:
            "blocked"
        });

    return res.status(200).json({
      success: true,
      message:
        "Vendor wallet blocked successfully",
      data: {
        wallet
      }
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Deactivate Vendor Wallet
|--------------------------------------------------------------------------
*/

const deactivateWallet =
  async (
    req,
    res,
    next
  ) => {
    try {
      const wallet =
        await walletService
          .changeWalletStatus({
            vendorId:
              req.params.vendorId,

            status:
              "inactive"
          });

      return res.status(200).json({
        success: true,
        message:
          "Vendor wallet deactivated successfully",
        data: {
          wallet
        }
      });
    } catch (error) {
      return next(
        error
      );
    }
  };

/*
|--------------------------------------------------------------------------
| List Vendor Wallets
|--------------------------------------------------------------------------
*/

const listWallets = async (
  req,
  res,
  next
) => {
  try {
    const result =
      await walletService
        .listWallets({
          page:
            req.query.page,

          limit:
            req.query.limit,

          search:
            req.query.search,

          status:
            req.query.status
        });

    return res.status(200).json({
      success: true,
      message:
        "Vendor wallets fetched successfully",
      data:
        result.data,
      pagination:
        result.pagination
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Get Wallet Statistics
|--------------------------------------------------------------------------
*/

const getWalletStatistics =
  async (
    req,
    res,
    next
  ) => {
    try {
      const statistics =
        await walletService
          .getWalletStatistics();

      return res.status(200).json({
        success: true,
        message:
          "Wallet statistics fetched successfully",
        data:
          statistics
      });
    } catch (error) {
      return next(
        error
      );
    }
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

  activateWallet,

  blockWallet,

  deactivateWallet,

  listWallets,

  getWalletStatistics
};