"use strict";

const Joi = require(
  "joi"
);

/*
|--------------------------------------------------------------------------
| Wallet Constants
|--------------------------------------------------------------------------
*/

const WALLET_STATUSES = [
  "active",
  "blocked",
  "inactive"
];

const CREDIT_TRANSACTION_TYPES = [
  "credit",
  "refund",
  "adjustment",
  "commission_reversal"
];

const DEBIT_TRANSACTION_TYPES = [
  "adjustment",
  "penalty"
];

const PAYMENT_METHODS = [
  "cash",
  "bank_transfer",
  "easypaisa",
  "jazzcash",
  "cheque",
  "adjustment",
  "system"
];

/*
|--------------------------------------------------------------------------
| Common Validation Fields
|--------------------------------------------------------------------------
*/

const vendorIdField =
  Joi.number()
    .integer()
    .positive()
    .required()
    .messages({
      "any.required":
        "Vendor ID is required",
      "number.base":
        "Vendor ID must be a number",
      "number.integer":
        "Vendor ID must be an integer",
      "number.positive":
        "Vendor ID must be greater than zero"
    });

const optionalBookingIdField =
  Joi.number()
    .integer()
    .positive()
    .allow(
      null
    )
    .optional()
    .messages({
      "number.base":
        "Booking ID must be a number",
      "number.integer":
        "Booking ID must be an integer",
      "number.positive":
        "Booking ID must be greater than zero"
    });

const amountField =
  Joi.number()
    .positive()
    .precision(
      2
    )
    .max(
      999999999.99
    )
    .required()
    .messages({
      "any.required":
        "Amount is required",
      "number.base":
        "Amount must be a number",
      "number.positive":
        "Amount must be greater than zero",
      "number.max":
        "Amount exceeds the maximum allowed value"
    });

const adminIdField =
  Joi.number()
    .integer()
    .positive()
    .allow(
      null
    )
    .optional()
    .messages({
      "number.base":
        "Admin ID must be a number",
      "number.integer":
        "Admin ID must be an integer",
      "number.positive":
        "Admin ID must be greater than zero"
    });

const referenceNumberField =
  Joi.string()
    .trim()
    .max(
      150
    )
    .allow(
      "",
      null
    )
    .optional()
    .messages({
      "string.base":
        "Reference number must be text",
      "string.max":
        "Reference number cannot exceed 150 characters"
    });

const descriptionField =
  Joi.string()
    .trim()
    .max(
      1000
    )
    .allow(
      "",
      null
    )
    .optional()
    .messages({
      "string.base":
        "Description must be text",
      "string.max":
        "Description cannot exceed 1000 characters"
    });

const receiptUrlField =
  Joi.string()
    .trim()
    .uri({
      scheme: [
        "http",
        "https"
      ]
    })
    .max(
      1000
    )
    .allow(
      "",
      null
    )
    .optional()
    .messages({
      "string.base":
        "Receipt URL must be text",
      "string.uri":
        "Receipt URL must be a valid HTTP or HTTPS URL",
      "string.max":
        "Receipt URL cannot exceed 1000 characters"
    });

/*
|--------------------------------------------------------------------------
| Vendor ID Params Schema
|--------------------------------------------------------------------------
*/

const vendorIdParamsSchema =
  Joi.object({
    vendorId:
      vendorIdField
  }).required();

/*
|--------------------------------------------------------------------------
| Create Vendor Wallet Schema
|--------------------------------------------------------------------------
*/

const createWalletSchema =
  Joi.object({
    vendorId:
      vendorIdField
  })
    .required()
    .unknown(
      false
    );

/*
|--------------------------------------------------------------------------
| Credit Wallet Schema
|--------------------------------------------------------------------------
*/

const creditWalletSchema =
  Joi.object({
    vendorId:
      Joi.number()
        .integer()
        .positive()
        .optional(),

    amount:
      amountField,

    transactionType:
      Joi.string()
        .valid(
          ...CREDIT_TRANSACTION_TYPES
        )
        .default(
          "credit"
        )
        .messages({
          "any.only":
            "Invalid wallet credit transaction type"
        }),

    paymentMethod:
      Joi.string()
        .valid(
          ...PAYMENT_METHODS
        )
        .default(
          "system"
        )
        .messages({
          "any.only":
            "Invalid payment method"
        }),

    bookingId:
      optionalBookingIdField,

    referenceNumber:
      referenceNumberField,

    description:
      descriptionField,

    receiptUrl:
      receiptUrlField,

    createdByAdminId:
      adminIdField
  })
    .required()
    .unknown(
      false
    );

    /*
|--------------------------------------------------------------------------
| Debit Wallet Schema
|--------------------------------------------------------------------------
*/

const debitWalletSchema =
  Joi.object({
    vendorId:
      Joi.number()
        .integer()
        .positive()
        .optional(),

    amount:
      amountField,

    transactionType:
      Joi.string()
        .valid(
          ...DEBIT_TRANSACTION_TYPES
        )
        .default(
          "adjustment"
        )
        .messages({
          "any.only":
            "Invalid wallet debit transaction type"
        }),

    paymentMethod:
      Joi.string()
        .valid(
          ...PAYMENT_METHODS
        )
        .default(
          "system"
        )
        .messages({
          "any.only":
            "Invalid payment method"
        }),

    bookingId:
      optionalBookingIdField,

    referenceNumber:
      referenceNumberField,

    description:
      descriptionField,

    receiptUrl:
      receiptUrlField,

    createdByAdminId:
      adminIdField
  })
    .required()
    .unknown(false);

/*
|--------------------------------------------------------------------------
| Change Wallet Status Schema
|--------------------------------------------------------------------------
*/

const changeWalletStatusSchema =
  Joi.object({
    status:
      Joi.string()
        .valid(
          ...WALLET_STATUSES
        )
        .required()
        .messages({
          "any.required":
            "Wallet status is required",
          "any.only":
            "Invalid wallet status"
        })
  })
    .required()
    .unknown(false);

/*
|--------------------------------------------------------------------------
| Wallet List Query Schema
|--------------------------------------------------------------------------
*/

const listWalletsQuerySchema =
  Joi.object({
    page:
      Joi.number()
        .integer()
        .min(1)
        .default(1),

    limit:
      Joi.number()
        .integer()
        .min(1)
        .max(100)
        .default(20),

    search:
      Joi.string()
        .trim()
        .max(100)
        .allow(
          "",
          null
        )
        .optional(),

    status:
      Joi.string()
        .valid(
          ...WALLET_STATUSES
        )
        .allow(
          "",
          null
        )
        .optional()
  })
    .required()
    .unknown(false);

/*
|--------------------------------------------------------------------------
| Wallet Statistics Query Schema
|--------------------------------------------------------------------------
*/

const walletStatisticsQuerySchema =
  Joi.object({})
    .required()
    .unknown(false);

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  vendorIdParamsSchema,

  createWalletSchema,

  creditWalletSchema,

  debitWalletSchema,

  changeWalletStatusSchema,

  listWalletsQuerySchema,

  walletStatisticsQuerySchema
};