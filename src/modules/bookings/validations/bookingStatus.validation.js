const {
  z
} = require("zod");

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
      (value) => {
        if (
          value === undefined ||
          value === null
        ) {
          return null;
        }

        const normalizedValue =
          value.trim();

        return (
          normalizedValue ||
          null
        );
      }
    )
    .refine(
      (value) =>
        value === null ||
        value.length <= 1000,
      {
        message:
          "Remarks must not exceed 1000 characters"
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
| Status Update Body
|--------------------------------------------------------------------------
*/

const statusUpdateBodySchema =
  z
    .object({
      remarks:
        optionalRemarksSchema
          .optional(),

      note:
        optionalRemarksSchema
          .optional(),

      notes:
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
          body.note ??
          body.notes ??
          null
      })
    );

/*
|--------------------------------------------------------------------------
| Driver On the Way
|--------------------------------------------------------------------------
*/

const markDriverOnTheWaySchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        statusUpdateBodySchema
          .optional()
          .default({})
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Driver Arrived
|--------------------------------------------------------------------------
*/

const markDriverArrivedSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        statusUpdateBodySchema
          .optional()
          .default({})
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Ride Started
|--------------------------------------------------------------------------
*/

const markRideStartedSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        statusUpdateBodySchema
          .optional()
          .default({})
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Ride Completed
|--------------------------------------------------------------------------
*/

const markRideCompletedSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        statusUpdateBodySchema
          .optional()
          .default({})
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Get Booking Status Timeline
|--------------------------------------------------------------------------
*/

const getBookingStatusTimelineSchema =
  z
    .object({
      params:
        bookingIdParamsSchema
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  markDriverOnTheWaySchema,
  markDriverArrivedSchema,
  markRideStartedSchema,
  markRideCompletedSchema,
  getBookingStatusTimelineSchema
};
