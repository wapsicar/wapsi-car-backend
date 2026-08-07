"use strict";

const {
  z
} = require(
  "zod"
);

/*
|--------------------------------------------------------------------------
| Shared Helpers
|--------------------------------------------------------------------------
*/

const positiveIntegerSchema =
  (
    fieldLabel
  ) =>
    z
      .union([
        z.string(),
        z.number()
      ])
      .transform(
        (
          value
        ) =>
          Number(
            value
          )
      )
      .refine(
        (
          value
        ) =>
          Number.isInteger(
            value
          ) &&
          value > 0,
        {
          message:
            `${fieldLabel} must be a valid positive integer`
        }
      );

const optionalRemarksSchema =
  z
    .union([
      z.string(),
      z.null(),
      z.undefined()
    ])
    .transform(
      (
        value
      ) => {
        if (
          value ===
            undefined ||
          value ===
            null
        ) {
          return null;
        }

        const normalizedValue =
          String(
            value
          )
            .trim();

        return normalizedValue.length ===
          0
          ? null
          : normalizedValue;
      }
    )
    .refine(
      (
        value
      ) =>
        value ===
          null ||
        value.length <=
          1000,
      {
        message:
          "Remarks must not exceed 1000 characters"
      }
    );

const otpSchema =
  z
    .union([
      z.string(),
      z.number()
    ])
    .transform(
      (
        value
      ) =>
        String(
          value
        )
          .trim()
    )
    .refine(
      (
        value
      ) =>
        /^\d{4,8}$/.test(
          value
        ),
      {
        message:
          "OTP must be a valid 4 to 8 digit number"
      }
    );

/*
|--------------------------------------------------------------------------
| Params
|--------------------------------------------------------------------------
*/

const bookingIdParamsSchema =
  z
    .object({
      bookingId:
        positiveIntegerSchema(
          "Booking ID"
        )
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Send Ride Start OTP
|--------------------------------------------------------------------------
*/

const sendRideStartOtpSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        z
          .object({
            remarks:
              optionalRemarksSchema
                .optional()
          })
          .passthrough()
          .optional()
          .default({})
          .transform(
            (
              body
            ) => ({
              ...body,

              remarks:
                body.remarks ??
                null
            })
          )
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Verify Ride Start OTP
|--------------------------------------------------------------------------
*/

const verifyRideStartOtpSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        z
          .object({
            otp:
              otpSchema,

            remarks:
              optionalRemarksSchema
                .optional()
          })
          .passthrough()
          .transform(
            (
              body
            ) => ({
              ...body,

              remarks:
                body.remarks ??
                null
            })
          )
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Resend Ride Start OTP
|--------------------------------------------------------------------------
*/

const resendRideStartOtpSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        z
          .object({
            remarks:
              optionalRemarksSchema
                .optional()
          })
          .passthrough()
          .optional()
          .default({})
          .transform(
            (
              body
            ) => ({
              ...body,

              remarks:
                body.remarks ??
                null
            })
          )
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  sendRideStartOtpSchema,
  verifyRideStartOtpSchema,
  resendRideStartOtpSchema
};
