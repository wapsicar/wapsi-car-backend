const {
  z
} = require("zod");

/*
|--------------------------------------------------------------------------
| Shared Validation Helpers
|--------------------------------------------------------------------------
*/

const positiveIntegerParam = (
  fieldLabel
) =>
  z
    .union([
      z.string(),
      z.number()
    ])
    .transform((value) =>
      Number(value)
    )
    .refine(
      (value) =>
        Number.isInteger(value) &&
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
    .transform((value) => {
      if (
        value === undefined ||
        value === null
      ) {
        return null;
      }

      const normalizedValue =
        String(value).trim();

      return normalizedValue || null;
    })
    .refine(
      (value) =>
        value === null ||
        value.length <= 1000,
      {
        message:
          "Remarks cannot exceed 1000 characters"
      }
    );

const optionalFareSchema =
  z
    .union([
      z.string(),
      z.number(),
      z.null(),
      z.undefined()
    ])
    .transform((value) => {
      if (
        value === undefined ||
        value === null ||
        value === ""
      ) {
        return null;
      }

      return Number(value);
    })
    .refine(
      (value) =>
        value === null ||
        (
          Number.isFinite(value) &&
          value > 0
        ),
      {
        message:
          "Fare must be a valid amount greater than zero"
      }
    )
    .refine(
      (value) =>
        value === null ||
        value <= 999999999.99,
      {
        message:
          "Fare exceeds the maximum allowed amount"
      }
    )
    .transform((value) =>
      value === null
        ? null
        : Number(
            value.toFixed(2)
          )
    );

const requiredFareSchema =
  z
    .union([
      z.string(),
      z.number()
    ])
    .refine(
      (value) =>
        value !== "",
      {
        message:
          "Counter offer fare is required"
      }
    )
    .transform((value) =>
      Number(value)
    )
    .refine(
      (value) =>
        Number.isFinite(value) &&
        value > 0,
      {
        message:
          "Counter offer fare must be a valid amount greater than zero"
      }
    )
    .refine(
      (value) =>
        value <= 999999999.99,
      {
        message:
          "Counter offer fare exceeds the maximum allowed amount"
      }
    )
    .transform((value) =>
      Number(
        value.toFixed(2)
      )
    );

/*
|--------------------------------------------------------------------------
| Booking ID Params
|--------------------------------------------------------------------------
*/

const bookingIdParamsSchema =
  z
    .object({
      bookingId:
        positiveIntegerParam(
          "Booking ID"
        )
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Counter Offer ID Params
|--------------------------------------------------------------------------
*/

const counterOfferIdParamsSchema =
  z
    .object({
      counterOfferId:
        positiveIntegerParam(
          "Counter offer ID"
        )
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Accept Booking Schema
|--------------------------------------------------------------------------
| Vendor user ki offered fare par booking accept karega.
| final_fare/finalFare optional hai because service booking fare use kar sakti hai.
|--------------------------------------------------------------------------
*/

const bookingAcceptSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        z
          .object({
            final_fare:
              optionalFareSchema
                .optional(),

            finalFare:
              optionalFareSchema
                .optional(),

            remarks:
              optionalRemarksSchema
                .optional()
          })
          .passthrough()
          .superRefine(
            (
              body,
              context
            ) => {
              const snakeCaseFare =
                body.final_fare;

              const camelCaseFare =
                body.finalFare;

              if (
                snakeCaseFare !==
                  undefined &&
                snakeCaseFare !==
                  null &&
                camelCaseFare !==
                  undefined &&
                camelCaseFare !==
                  null &&
                snakeCaseFare !==
                  camelCaseFare
              ) {
                context.addIssue({
                  code:
                    z.ZodIssueCode
                      .custom,

                  path: [
                    "final_fare"
                  ],

                  message:
                    "final_fare and finalFare must contain the same amount"
                });
              }
            }
          )
          .transform(
            (body) => {
              const finalFare =
                body.finalFare ??
                body.final_fare ??
                null;

              return {
                ...body,

                finalFare,

                final_fare:
                  finalFare,

                remarks:
                  body.remarks ??
                  null
              };
            }
          )
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Reject Booking Schema
|--------------------------------------------------------------------------
*/

const bookingRejectSchema =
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
          .transform(
            (body) => ({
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
| Create Counter Offer Schema
|--------------------------------------------------------------------------
| Supported request keys:
| - counter_fare
| - counterFare
| - amount
|--------------------------------------------------------------------------
*/

const createCounterOfferSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        z
          .object({
            counter_fare:
              requiredFareSchema
                .optional(),

            counterFare:
              requiredFareSchema
                .optional(),

            amount:
              requiredFareSchema
                .optional(),

            remarks:
              optionalRemarksSchema
                .optional()
          })
          .passthrough()
          .superRefine(
            (
              body,
              context
            ) => {
              const submittedValues =
                [
                  body.counter_fare,
                  body.counterFare,
                  body.amount
                ].filter(
                  (value) =>
                    value !==
                      undefined &&
                    value !== null
                );

              if (
                submittedValues.length ===
                0
              ) {
                context.addIssue({
                  code:
                    z.ZodIssueCode
                      .custom,

                  path: [
                    "counter_fare"
                  ],

                  message:
                    "Counter offer fare is required"
                });

                return;
              }

              const uniqueValues =
                new Set(
                  submittedValues
                );

              if (
                uniqueValues.size > 1
              ) {
                context.addIssue({
                  code:
                    z.ZodIssueCode
                      .custom,

                  path: [
                    "counter_fare"
                  ],

                  message:
                    "counter_fare, counterFare and amount must contain the same amount"
                });
              }
            }
          )
          .transform(
            (body) => {
              const counterFare =
                body.counterFare ??
                body.counter_fare ??
                body.amount;

              return {
                ...body,

                counterFare,

                counter_fare:
                  counterFare,

                amount:
                  counterFare,

                remarks:
                  body.remarks ??
                  null
              };
            }
          )
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Accept Counter Offer Schema
|--------------------------------------------------------------------------
*/

const acceptCounterOfferSchema =
  z
    .object({
      params:
        counterOfferIdParamsSchema,

      body:
        z
          .object({
            remarks:
              optionalRemarksSchema
                .optional()
          })
          .passthrough()
          .transform(
            (body) => ({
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
| Reject Counter Offer Schema
|--------------------------------------------------------------------------
*/

const rejectCounterOfferSchema =
  z
    .object({
      params:
        counterOfferIdParamsSchema,

      body:
        z
          .object({
            remarks:
              optionalRemarksSchema
                .optional()
          })
          .passthrough()
          .transform(
            (body) => ({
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
| Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  acceptBookingSchema: bookingAcceptSchema,
  rejectBookingSchema: bookingRejectSchema,
  createCounterOfferSchema,
  acceptCounterOfferSchema,
  rejectCounterOfferSchema
};