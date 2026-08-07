const { z } = require("zod");

/*
|--------------------------------------------------------------------------
| Reusable Validators
|--------------------------------------------------------------------------
*/

const positiveIntegerSchema = (
  fieldName
) =>
  z.coerce
    .number({
      required_error:
        `${fieldName} is required`,
      invalid_type_error:
        `${fieldName} must be a valid number`
    })
    .int(
      `${fieldName} must be an integer`
    )
    .positive(
      `${fieldName} must be greater than zero`
    );

const optionalRemarksSchema =
  z
    .string({
      invalid_type_error:
        "Remarks must be a string"
    })
    .trim()
    .max(
      1000,
      "Remarks cannot exceed 1000 characters"
    )
    .nullable()
    .optional();

/*
|--------------------------------------------------------------------------
| Assign Driver and Vehicle
|--------------------------------------------------------------------------
| Vendor accepted booking ke liye driver aur vehicle select karega.
|--------------------------------------------------------------------------
*/

const assignDriverSchema =
  z.object({
    params: z.object({
      bookingId:
        positiveIntegerSchema(
          "Booking ID"
        )
    }),

    body: z
      .object({
        driverId:
          positiveIntegerSchema(
            "Driver ID"
          ),

        vehicleId:
          positiveIntegerSchema(
            "Vehicle ID"
          ),

        remarks:
          optionalRemarksSchema
      })
      .strict(
        "Unknown fields are not allowed"
      )
  });

/*
|--------------------------------------------------------------------------
| Driver Accept Assignment
|--------------------------------------------------------------------------
*/

const acceptAssignmentSchema =
  z.object({
    params: z.object({
      assignmentId:
        positiveIntegerSchema(
          "Assignment ID"
        )
    }),

    body: z
      .object({
        remarks:
          optionalRemarksSchema
      })
      .strict(
        "Unknown fields are not allowed"
      )
      .default({})
  });

/*
|--------------------------------------------------------------------------
| Driver Reject Assignment
|--------------------------------------------------------------------------
*/

const rejectAssignmentSchema =
  z.object({
    params: z.object({
      assignmentId:
        positiveIntegerSchema(
          "Assignment ID"
        )
    }),

    body: z
      .object({
        reason: z
          .string({
            required_error:
              "Rejection reason is required",
            invalid_type_error:
              "Rejection reason must be a string"
          })
          .trim()
          .min(
            3,
            "Rejection reason must contain at least 3 characters"
          )
          .max(
            1000,
            "Rejection reason cannot exceed 1000 characters"
          ),

        remarks:
          optionalRemarksSchema
      })
      .strict(
        "Unknown fields are not allowed"
      )
  });

/*
|--------------------------------------------------------------------------
| Cancel Assignment by Vendor
|--------------------------------------------------------------------------
*/

const cancelAssignmentSchema =
  z.object({
    params: z.object({
      assignmentId:
        positiveIntegerSchema(
          "Assignment ID"
        )
    }),

    body: z
      .object({
        reason: z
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
            "Cancellation reason cannot exceed 1000 characters"
          )
      })
      .strict(
        "Unknown fields are not allowed"
      )
  });

/*
|--------------------------------------------------------------------------
| Get Assignment by ID
|--------------------------------------------------------------------------
*/

const getAssignmentSchema =
  z.object({
    params: z.object({
      assignmentId:
        positiveIntegerSchema(
          "Assignment ID"
        )
    })
  });

/*
|--------------------------------------------------------------------------
| Get Booking Assignment
|--------------------------------------------------------------------------
*/

const getBookingAssignmentSchema =
  z.object({
    params: z.object({
      bookingId:
        positiveIntegerSchema(
          "Booking ID"
        )
    })
  });

/*
|--------------------------------------------------------------------------
| Vendor Assignment Listing
|--------------------------------------------------------------------------
*/

const listVendorAssignmentsSchema =
  z.object({
    query: z
      .object({
        page: z.coerce
          .number()
          .int()
          .positive()
          .default(1),

        limit: z.coerce
          .number()
          .int()
          .min(1)
          .max(100)
          .default(20),

        status: z
          .enum([
            "pending_driver_response",
            "accepted",
            "rejected",
            "cancelled",
            "expired",
            "completed"
          ])
          .optional(),

        driverId:
          positiveIntegerSchema(
            "Driver ID"
          ).optional(),

        vehicleId:
          positiveIntegerSchema(
            "Vehicle ID"
          ).optional(),

        bookingId:
          positiveIntegerSchema(
            "Booking ID"
          ).optional(),

        search: z
          .string()
          .trim()
          .max(
            100,
            "Search cannot exceed 100 characters"
          )
          .optional()
      })
      .strict(
        "Unknown query parameters are not allowed"
      )
  });

/*
|--------------------------------------------------------------------------
| Driver Assignment Listing
|--------------------------------------------------------------------------
*/

const listDriverAssignmentsSchema =
  z.object({
    query: z
      .object({
        page: z.coerce
          .number()
          .int()
          .positive()
          .default(1),

        limit: z.coerce
          .number()
          .int()
          .min(1)
          .max(100)
          .default(20),

        status: z
          .enum([
            "pending_driver_response",
            "accepted",
            "rejected",
            "cancelled",
            "expired",
            "completed"
          ])
          .optional(),

        bookingId:
          positiveIntegerSchema(
            "Booking ID"
          ).optional()
      })
      .strict(
        "Unknown query parameters are not allowed"
      )
  });

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  assignDriverSchema,
  acceptAssignmentSchema,
  rejectAssignmentSchema,
  cancelAssignmentSchema,
  getAssignmentSchema,
  getBookingAssignmentSchema,
  listVendorAssignmentsSchema,
  listDriverAssignmentsSchema
};