"use strict";

const express = require(
  "express"
);

const walletController = require(
  "../controllers/wallet.controller"
);

const walletValidation = require(
  "../validations/wallet.validation"
);

/*
|--------------------------------------------------------------------------
| Middlewares
|--------------------------------------------------------------------------
*/

const {
  authenticate,
  requireAccountType
} = require(
  "../../../middlewares/authentication.middleware"
);

const {
  validate
} = require(
  "../../../middlewares/validate.middleware"
);
const permissions = require("../../../middlewares/permission.middleware");
const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| Authentication and Authorization
|--------------------------------------------------------------------------
|
| Is router ke tamam endpoints sirf authenticated admin accounts ke liye hain.
|
*/

router.use(
  authenticate
);

router.use(
  requireAccountType(
    "admin"
  )
);

/*
|--------------------------------------------------------------------------
| Wallet Statistics
|--------------------------------------------------------------------------
|
| GET /wallets/statistics
|
| Important:
| Static route ko /:vendorId se pehle register karna zaroori hai.
|
*/

router.get(
  "/statistics",

  permissions.requireViewPermission("wallets"),

  validate(
    walletValidation
      .walletStatisticsQuerySchema,
    "query"
  ),

  walletController
    .getWalletStatistics
);

/*
|--------------------------------------------------------------------------
| List Vendor Wallets
|--------------------------------------------------------------------------
|
| GET /wallets
|
| Query:
| - page
| - limit
| - search
| - status
|
*/

router.get(
  "/",

  permissions.requireViewPermission("wallets"),

  validate(
    walletValidation
      .listWalletsQuerySchema,
    "query"
  ),

  walletController
    .listWallets
);

/*
|--------------------------------------------------------------------------
| Create Vendor Wallet
|--------------------------------------------------------------------------
|
| POST /wallets
|
| Body:
| {
|   "vendorId": 1
| }
|
*/

router.post(
  "/",

  permissions.requireCreatePermission("wallets"),

  validate(
    walletValidation
      .createWalletSchema,
    "body"
  ),

  walletController
    .createVendorWallet
);

/*
|--------------------------------------------------------------------------
| Create Vendor Wallet by Vendor ID
|--------------------------------------------------------------------------
|
| POST /wallets/vendor/:vendorId
|
*/

router.post(
  "/vendor/:vendorId",

  permissions.requireCreatePermission("wallets"),

  validate(
    walletValidation
      .vendorIdParamsSchema,
    "params"
  ),

  walletController
    .createVendorWallet
);

/*
|--------------------------------------------------------------------------
| Get Vendor Wallet Summary
|--------------------------------------------------------------------------
|
| GET /wallets/vendor/:vendorId/summary
|
*/

router.get(
  "/vendor/:vendorId/summary",

  permissions.requireViewPermission("wallets"),

  validate(
    walletValidation
      .vendorIdParamsSchema,
    "params"
  ),

  walletController
    .getVendorWalletSummary
);

/*
|--------------------------------------------------------------------------
| Credit Vendor Wallet
|--------------------------------------------------------------------------
|
| POST /wallets/vendor/:vendorId/credit
|
*/

router.post(
  "/vendor/:vendorId/credit",

  permissions.requireEditPermission("wallets"),

  validate(
    walletValidation
      .vendorIdParamsSchema,
    "params"
  ),

  validate(
    walletValidation
      .creditWalletSchema,
    "body"
  ),

  walletController
    .creditWallet
);

/*
|--------------------------------------------------------------------------
| Debit Vendor Wallet
|--------------------------------------------------------------------------
|
| POST /wallets/vendor/:vendorId/debit
|
*/

router.post(
  "/vendor/:vendorId/debit",

  permissions.requireEditPermission("wallets"),

  validate(
    walletValidation
      .vendorIdParamsSchema,
    "params"
  ),

  validate(
    walletValidation
      .debitWalletSchema,
    "body"
  ),

  walletController
    .debitWallet
);

/*
|--------------------------------------------------------------------------
| Change Vendor Wallet Status
|--------------------------------------------------------------------------
|
| PATCH /wallets/vendor/:vendorId/status
|
| Body:
| {
|   "status": "active"
| }
|
*/

router.patch(
  "/vendor/:vendorId/status",

  permissions.requireEditPermission("wallets"),

  validate(
    walletValidation
      .vendorIdParamsSchema,
    "params"
  ),

  validate(
    walletValidation
      .changeWalletStatusSchema,
    "body"
  ),

  walletController
    .changeWalletStatus
);

/*
|--------------------------------------------------------------------------
| Activate Vendor Wallet
|--------------------------------------------------------------------------
|
| PATCH /wallets/vendor/:vendorId/activate
|
*/

router.patch(
  "/vendor/:vendorId/activate",

  permissions.requireEditPermission("wallets"),

  validate(
    walletValidation
      .vendorIdParamsSchema,
    "params"
  ),

  walletController
    .activateWallet
);

/*
|--------------------------------------------------------------------------
| Block Vendor Wallet
|--------------------------------------------------------------------------
|
| PATCH /wallets/vendor/:vendorId/block
|
*/

router.patch(
  "/vendor/:vendorId/block",

  permissions.requireEditPermission("wallets"),

  validate(
    walletValidation
      .vendorIdParamsSchema,
    "params"
  ),

  walletController
    .blockWallet
);

/*
|--------------------------------------------------------------------------
| Deactivate Vendor Wallet
|--------------------------------------------------------------------------
|
| PATCH /wallets/vendor/:vendorId/deactivate
|
*/

router.patch(
  "/vendor/:vendorId/deactivate",

  permissions.requireEditPermission("wallets"),

  validate(
    walletValidation
      .vendorIdParamsSchema,
    "params"
  ),

  walletController
    .deactivateWallet
);

/*
|--------------------------------------------------------------------------
| Get Vendor Wallet
|--------------------------------------------------------------------------
|
| GET /wallets/vendor/:vendorId
|
| Dynamic vendor route ko static routes ke baad register kiya gaya hai.
|
*/

router.get(
  "/vendor/:vendorId",

  permissions.requireViewPermission("wallets"),

  validate(
    walletValidation
      .vendorIdParamsSchema,
    "params"
  ),

  walletController
    .getVendorWallet
);

/*
|--------------------------------------------------------------------------
| Module Export
|--------------------------------------------------------------------------
*/

module.exports =
  router;
