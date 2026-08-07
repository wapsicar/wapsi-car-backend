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
          Number.isInteger(
            value
          ) &&
          value > 0,
        {
          message:
            `${fieldLabel} must be a valid positive integer`
        }
      );

const optionalMoneySchema =
  z
    .union([
      z.string(),
      z.number(),
      z.null(),
      z.undefined()
    ])
    .transform(
      (value) => {
        if (
          value ===
            undefined ||
          value ===
            null ||
          value === ""
        ) {
          return null;
        }

        return Number(
          value
        );
      }
    )
    .refine(
      (value) =>
        value ===
          null ||
        (
          Number.isFinite(
            value
          ) &&
          value >= 0
        ),
      {
        message:
          "Amount must be a valid number"
      }
    )
    .transform(
      (value) =>
        value ===
        null
          ? null
          : Number(
              value.toFixed(
                2
              )
            )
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

const assignmentIdParamsSchema =
  z
    .object({
      assignmentId:
        positiveIntegerSchema(
          "Assignment ID"
        )
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Assign Booking
|--------------------------------------------------------------------------
*/

const assignBookingSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        z
          .object({
            vendorId:
              positiveIntegerSchema(
                "Vendor ID"
              ),

            driverId:
              positiveIntegerSchema(
                "Driver ID"
              ),

            vehicleId:
              positiveIntegerSchema(
                "Vehicle ID"
              ),

            commissionAmount:
              optionalMoneySchema
                .optional()
          })
          .passthrough()
          .transform(
            (
              body
            ) => ({
              ...body,

              commissionAmount:
                body.commissionAmount ??
                null
            })
          )
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Reassign Driver
|--------------------------------------------------------------------------
*/

const reassignDriverSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        z
          .object({
            newDriverId:
              positiveIntegerSchema(
                "New Driver ID"
              )
          })
          .passthrough()
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Change Vehicle
|--------------------------------------------------------------------------
*/

const changeVehicleSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        z
          .object({
            newVehicleId:
              positiveIntegerSchema(
                "New Vehicle ID"
              )
          })
          .passthrough()
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Cancel Assignment
|--------------------------------------------------------------------------
*/

const cancelAssignmentSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        z
          .object({})
          .passthrough()
          .optional()
          .default({})
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Complete Assignment
|--------------------------------------------------------------------------
*/


const completeAssignmentSchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      body:
        z
          .object({})
          .passthrough()
          .default({})
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Get Assignment by ID
|--------------------------------------------------------------------------
*/

const getAssignmentByIdSchema =
  z
    .object({
      params:
        assignmentIdParamsSchema
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Get Assignment by Booking ID
|--------------------------------------------------------------------------
*/

const getAssignmentByBookingIdSchema =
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
  assignBookingSchema,
  reassignDriverSchema,
  changeVehicleSchema,
  cancelAssignmentSchema,
  completeAssignmentSchema,
  getAssignmentByIdSchema,
  getAssignmentByBookingIdSchema
};