const {
  z
} = require(
  "zod"
);

/*
|--------------------------------------------------------------------------
| Booking ID
|--------------------------------------------------------------------------
*/

const bookingIdSchema =
  z
    .union([
      z.string(),
      z.number()
    ])
    .transform(
      (value) =>
        Number(value)
    )
    .refine(
      (value) =>
        Number.isSafeInteger(
          value
        ) &&
        value > 0,
      {
        message:
          "Booking ID must be a valid positive integer"
      }
    );

/*
|--------------------------------------------------------------------------
| Cancellation Reason
|--------------------------------------------------------------------------
*/

const cancellationReasonSchema =
  z
    .string({
      required_error:
        "Cancellation reason is required",

      invalid_type_error:
        "Cancellation reason must be a string"
    })
    .trim()
    .min(
      3,
      "Cancellation reason must contain at least 3 characters"
    )
    .max(
      1000,
      "Cancellation reason must not exceed 1000 characters"
    );

/*
|--------------------------------------------------------------------------
| Cancel Booking
|--------------------------------------------------------------------------
*/

const cancelBookingSchema =
  z
    .object({
      params:
        z
          .object({
            bookingId:
              bookingIdSchema
          })
          .passthrough(),

      body:
        z
          .object({
            cancellationReason:
              cancellationReasonSchema
                .optional(),

            cancellation_reason:
              cancellationReasonSchema
                .optional(),

            reason:
              cancellationReasonSchema
                .optional(),

            remarks:
              cancellationReasonSchema
                .optional()
          })
          .passthrough()
          .superRefine(
            (
              body,
              context
            ) => {
              const reason =
                body
                  .cancellationReason ??
                body
                  .cancellation_reason ??
                body
                  .reason ??
                body
                  .remarks;

              if (!reason) {
                context.addIssue({
                  code:
                    z.ZodIssueCode
                      .custom,

                  path: [
                    "cancellationReason"
                  ],

                  message:
                    "Cancellation reason is required"
                });
              }
            }
          )
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  cancelBookingSchema
};
