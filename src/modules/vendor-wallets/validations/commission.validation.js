"use strict";

const Joi = require(
  "joi"
);

/*
|--------------------------------------------------------------------------
| Constants
|--------------------------------------------------------------------------
*/

const COMMISSION_TYPES = [
  "percentage",
  "fixed"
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
| Common Fields
|--------------------------------------------------------------------------
*/

const vendorIdField =
  Joi.number()
    .integer()
    .positive()
    .required();

const bookingIdField =
  Joi.number()
    .integer()
    .positive()
    .required();

const driverIdField =
  Joi.number()
    .integer()
    .positive()
    .required();

const vehicleIdField =
  Joi.number()
    .integer()
    .positive()
    .required();

const serviceIdField =
  Joi.number()
    .integer()
    .positive();

const vehicleTypeIdField =
  Joi.number()
    .integer()
    .positive();

const fareField =
  Joi.number()
    .positive()
    .precision(2)
    .required();

const amountField =
  Joi.number()
    .positive()
    .precision(2)
    .required();

const commissionTypeField =
  Joi.string()
    .valid(
      ...COMMISSION_TYPES
    )
    .required();

const commissionValueField =
  Joi.number()
    .positive()
    .precision(2)
    .required();

const paymentMethodField =
  Joi.string()
    .valid(
      ...PAYMENT_METHODS
    );

const referenceNumberField =
  Joi.string()
    .trim()
    .max(100)
    .allow(
      "",
      null
    );

const descriptionField =
  Joi.string()
    .trim()
    .max(1000)
    .allow(
      "",
      null
    );

const receiptUrlField =
  Joi.string()
    .uri()
    .allow(
      "",
      null
    );

const adminIdField =
  Joi.number()
    .integer()
    .positive();

/*
|--------------------------------------------------------------------------
| Calculate Commission
|--------------------------------------------------------------------------
*/

const calculateCommissionSchema =
  Joi.object({
    fare:
      fareField,

    commissionType:
      commissionTypeField,

    commissionValue:
      commissionValueField
  });

/*
|--------------------------------------------------------------------------
| Applicable Commission Rule
|--------------------------------------------------------------------------
*/

const applicableCommissionRuleQuerySchema =
  Joi.object({
    vendorId:
      vendorIdField,

    serviceId:
      serviceIdField
        .allow(null),

    vehicleTypeId:
      vehicleTypeIdField
        .allow(null)
  });

/*
|--------------------------------------------------------------------------
| Booking Commission Preview
|--------------------------------------------------------------------------
*/

const bookingCommissionSchema =
  Joi.object({
    vendorId:
      vendorIdField,

    serviceId:
      serviceIdField
        .required(),

    vehicleTypeId:
      vehicleTypeIdField
        .required(),

    fare:
      fareField
  });
  /*
|--------------------------------------------------------------------------
| Deduct Commission
|--------------------------------------------------------------------------
*/

const deductCommissionParamsSchema =
  Joi.object({
    bookingId:
      bookingIdField
  });

const deductCommissionSchema =
  Joi.object({
    vendorId:
      vendorIdField,

    driverId:
      driverIdField,

    vehicleId:
      vehicleIdField
  });

/*
|--------------------------------------------------------------------------
| Reverse Commission
|--------------------------------------------------------------------------
*/

const reverseCommissionParamsSchema =
  Joi.object({
    bookingId:
      bookingIdField
  });

const reverseCommissionSchema =
  Joi.object({
    vendorId:
      vendorIdField,

    description:
      descriptionField
        .required(),

    referenceNumber:
      referenceNumberField,

    adminId:
      adminIdField
  });

/*
|--------------------------------------------------------------------------
| Refund Wallet
|--------------------------------------------------------------------------
*/

const refundWalletSchema =
  Joi.object({
    vendorId:
      vendorIdField,

    bookingId:
      bookingIdField,

    amount:
      amountField,

    paymentMethod:
      paymentMethodField
        .default("system"),

    referenceNumber:
      referenceNumberField,

    description:
      descriptionField
        .required(),

    receiptUrl:
      receiptUrlField,

    adminId:
      adminIdField
  });

/*
|--------------------------------------------------------------------------
| Wallet Adjustment
|--------------------------------------------------------------------------
*/

const walletAdjustmentSchema =
  Joi.object({
    vendorId:
      vendorIdField,

    amount:
      amountField,

    adjustmentType:
      Joi.string()
        .valid(
          "credit",
          "debit"
        )
        .required(),

    paymentMethod:
      paymentMethodField
        .default(
          "adjustment"
        ),

    referenceNumber:
      referenceNumberField,

    description:
      descriptionField
        .required(),

    receiptUrl:
      receiptUrlField,

    adminId:
      adminIdField
  });

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  calculateCommissionSchema,

  applicableCommissionRuleQuerySchema,

  bookingCommissionSchema,

  deductCommissionParamsSchema,

  deductCommissionSchema,

  reverseCommissionParamsSchema,

  reverseCommissionSchema,

  refundWalletSchema,

  walletAdjustmentSchema
};