"use strict";

const {
  z
} = require("zod");

/*
|--------------------------------------------------------------------------
| Booking Query Validation
|--------------------------------------------------------------------------
| Read-only booking query validation for:
| - Admin
| - User
| - Vendor
| - Driver
| - Dashboard / reports
| - Export / audit
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| Shared Helpers
|--------------------------------------------------------------------------
*/

const positiveIntegerSchema = (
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
        Number.isSafeInteger(
          value
        ) &&
        value > 0,
      {
        message:
          `${fieldLabel} must be a valid positive integer`
      }
    );

const optionalPositiveIntegerSchema =
  (
    fieldLabel
  ) =>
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
            value === undefined ||
            value === null ||
            value === ""
          ) {
            return undefined;
          }

          return Number(value);
        }
      )
      .refine(
        (value) =>
          value === undefined ||
          (
            Number
              .isSafeInteger(
                value
              ) &&
            value > 0
          ),
        {
          message:
            `${fieldLabel} must be a valid positive integer`
        }
      );

const optionalBooleanSchema =
  z
    .union([
      z.boolean(),
      z.number(),
      z.string(),
      z.null(),
      z.undefined()
    ])
    .transform((value) => {
      if (
        value === undefined ||
        value === null ||
        value === ""
      ) {
        return undefined;
      }

      if (
        value === true ||
        value === 1 ||
        value === "1" ||
        value === "true"
      ) {
        return true;
      }

      if (
        value === false ||
        value === 0 ||
        value === "0" ||
        value === "false"
      ) {
        return false;
      }

      return value;
    })
    .refine(
      (value) =>
        value === undefined ||
        typeof value ===
          "boolean",
      {
        message:
          "Value must be true or false"
      }
    );

const optionalStringSchema =
  (
    fieldLabel,
    maxLength = 255
  ) =>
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
            value === undefined ||
            value === null
          ) {
            return undefined;
          }

          const normalizedValue =
            String(value).trim();

          return normalizedValue ||
            undefined;
        }
      )
      .refine(
        (value) =>
          value === undefined ||
          value.length <=
            maxLength,
        {
          message:
            `${fieldLabel} cannot exceed ${maxLength} characters`
        }
      );

const requiredStringSchema =
  (
    fieldLabel,
    maxLength = 255
  ) =>
    z
      .union([
        z.string(),
        z.number()
      ])
      .transform((value) =>
        String(value).trim()
      )
      .refine(
        (value) =>
          value.length > 0,
        {
          message:
            `${fieldLabel} is required`
        }
      )
      .refine(
        (value) =>
          value.length <=
            maxLength,
        {
          message:
            `${fieldLabel} cannot exceed ${maxLength} characters`
        }
      );

const optionalDateSchema =
  (
    fieldLabel
  ) =>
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
            value === null ||
            value === ""
          ) {
            return undefined;
          }

          return String(
            value
          ).trim();
        }
      )
      .refine(
        (value) =>
          value === undefined ||
          /^\d{4}-\d{2}-\d{2}$/
            .test(value),
        {
          message:
            `${fieldLabel} must use YYYY-MM-DD format`
        }
      )
      .refine(
        (value) => {
          if (
            value === undefined
          ) {
            return true;
          }

          const parsedDate =
            new Date(
              `${value}T00:00:00.000Z`
            );

          return (
            !Number.isNaN(
              parsedDate.getTime()
            ) &&
            parsedDate
              .toISOString()
              .slice(0, 10) ===
              value
          );
        },
        {
          message:
            `${fieldLabel} must be a valid date`
        }
      );

const optionalAmountSchema =
  (
    fieldLabel
  ) =>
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
            value === undefined ||
            value === null ||
            value === ""
          ) {
            return undefined;
          }

          return Number(value);
        }
      )
      .refine(
        (value) =>
          value === undefined ||
          (
            Number.isFinite(
              value
            ) &&
            value >= 0
          ),
        {
          message:
            `${fieldLabel} must be a valid non-negative amount`
        }
      )
      .refine(
        (value) =>
          value === undefined ||
          value <=
            999999999.99,
        {
          message:
            `${fieldLabel} exceeds the maximum allowed amount`
        }
      )
      .transform(
        (value) =>
          value === undefined
            ? undefined
            : Number(
                value.toFixed(
                  2
                )
              )
      );

const optionalCsvSchema =
  (
    fieldLabel,
    maxItems = 50
  ) =>
    z
      .union([
        z.string(),
        z.array(
          z.union([
            z.string(),
            z.number()
          ])
        ),
        z.null(),
        z.undefined()
      ])
      .transform(
        (value) => {
          if (
            value === undefined ||
            value === null ||
            value === ""
          ) {
            return undefined;
          }

          const values =
            Array.isArray(
              value
            )
              ? value
              : String(value)
                  .split(",");

          const normalizedValues =
            values
              .map((item) =>
                String(
                  item
                ).trim()
              )
              .filter(Boolean);

          return normalizedValues
            .length > 0
            ? normalizedValues
            : undefined;
        }
      )
      .refine(
        (value) =>
          value === undefined ||
          value.length <=
            maxItems,
        {
          message:
            `${fieldLabel} cannot contain more than ${maxItems} values`
        }
      );

const optionalIdCsvSchema =
  (
    fieldLabel,
    maxItems = 50
  ) =>
    optionalCsvSchema(
      fieldLabel,
      maxItems
    )
      .transform(
        (values) => {
          if (!values) {
            return undefined;
          }

          return values.map(
            (value) =>
              Number(value)
          );
        }
      )
      .refine(
        (values) =>
          values === undefined ||
          values.every(
            (value) =>
              Number
                .isSafeInteger(
                  value
                ) &&
              value > 0
          ),
        {
          message:
            `${fieldLabel} must contain valid positive integers`
        }
      );

const bookingStatuses = [
  "searching_vendor",
  "counter_offer_pending",
  "vendor_accepted",
  "waiting_for_driver",
  "confirmed",
  "driver_on_the_way",
  "driver_arrived",
  "ride_started",
  "ride_completed",
  "cancelled_by_user",
  "cancelled_by_vendor",
  "cancelled_by_admin",
  "expired"
];

const optionalStatusSchema =
  optionalStringSchema(
    "Status",
    50
  )
    .refine(
      (value) =>
        value === undefined ||
        bookingStatuses
          .includes(value),
      {
        message:
          "Invalid booking status"
      }
    );

const optionalStatusesSchema =
  optionalCsvSchema(
    "Statuses",
    bookingStatuses.length
  )
    .refine(
      (values) =>
        values === undefined ||
        values.every(
          (value) =>
            bookingStatuses
              .includes(value)
        ),
      {
        message:
          "One or more booking statuses are invalid"
      }
    );

const allowedSortFields = [
  "id",
  "booking_number",
  "created_at",
  "updated_at",
  "expires_at",
  "accepted_at",
  "confirmed_at",
  "completed_at",
  "user_offered_fare",
  "final_fare",
  "commission_amount",
  "status"
];

const optionalSortFieldSchema =
  optionalStringSchema(
    "Sort field",
    50
  )
    .refine(
      (value) =>
        value === undefined ||
        allowedSortFields
          .includes(value),
      {
        message:
          "Invalid sort field"
      }
    );

const optionalSortDirectionSchema =
  optionalStringSchema(
    "Sort direction",
    10
  )
    .transform(
      (value) =>
        value === undefined
          ? undefined
          : value.toUpperCase()
    )
    .refine(
      (value) =>
        value === undefined ||
        [
          "ASC",
          "DESC"
        ].includes(value),
      {
        message:
          "Sort direction must be ASC or DESC"
      }
    );

/*
|--------------------------------------------------------------------------
| Query Schema
|--------------------------------------------------------------------------
*/

const bookingQueryObjectSchema =
  z
    .object({
      page:
        optionalPositiveIntegerSchema(
          "Page"
        )
          .default(1),

      limit:
        optionalPositiveIntegerSchema(
          "Limit"
        )
          .default(20)
          .refine(
            (value) =>
              value <= 100,
            {
              message:
                "Limit cannot exceed 100"
            }
          ),

      search:
        optionalStringSchema(
          "Search",
          200
        ),

      booking_id:
        optionalPositiveIntegerSchema(
          "Booking ID"
        ),

      user_id:
        optionalPositiveIntegerSchema(
          "User ID"
        ),

      service_id:
        optionalPositiveIntegerSchema(
          "Service ID"
        ),

      vehicle_type_id:
        optionalPositiveIntegerSchema(
          "Vehicle type ID"
        ),

      from_city_id:
        optionalPositiveIntegerSchema(
          "From city ID"
        ),

      to_city_id:
        optionalPositiveIntegerSchema(
          "To city ID"
        ),

      airport_id:
        optionalPositiveIntegerSchema(
          "Airport ID"
        ),

      vendor_id:
        optionalPositiveIntegerSchema(
          "Vendor ID"
        ),

      driver_id:
        optionalPositiveIntegerSchema(
          "Driver ID"
        ),

      vehicle_id:
        optionalPositiveIntegerSchema(
          "Vehicle ID"
        ),

      service_type:
        optionalStringSchema(
          "Service type",
          50
        ),

      service_types:
        optionalCsvSchema(
          "Service types",
          20
        ),

      airport_trip_type:
        optionalStringSchema(
          "Airport trip type",
          50
        ),

      package_type:
        optionalStringSchema(
          "Package type",
          50
        ),

      status:
        optionalStatusSchema,

      statuses:
        optionalStatusesSchema,

      from_city_ids:
        optionalIdCsvSchema(
          "From city IDs"
        ),

      to_city_ids:
        optionalIdCsvSchema(
          "To city IDs"
        ),

      date_from:
        optionalDateSchema(
          "Date from"
        ),

      date_to:
        optionalDateSchema(
          "Date to"
        ),

      completed_date_from:
        optionalDateSchema(
          "Completed date from"
        ),

      completed_date_to:
        optionalDateSchema(
          "Completed date to"
        ),

      cancelled_date_from:
        optionalDateSchema(
          "Cancelled date from"
        ),

      cancelled_date_to:
        optionalDateSchema(
          "Cancelled date to"
        ),

      minimum_fare:
        optionalAmountSchema(
          "Minimum fare"
        ),

      maximum_fare:
        optionalAmountSchema(
          "Maximum fare"
        ),

      minimum_commission:
        optionalAmountSchema(
          "Minimum commission"
        ),

      maximum_commission:
        optionalAmountSchema(
          "Maximum commission"
        ),

      include_deleted:
        optionalBooleanSchema,

      has_vendor:
        optionalBooleanSchema,

      has_driver:
        optionalBooleanSchema,

      has_vehicle:
        optionalBooleanSchema,

      sort_by:
        optionalSortFieldSchema,

      sort_direction:
        optionalSortDirectionSchema,

      date:
        optionalDateSchema(
          "Date"
        )
    })
    .passthrough()
    .superRefine(
      (
        query,
        context
      ) => {
        const validateRange =
          (
            fromField,
            toField,
            message
          ) => {
            if (
              query[fromField] &&
              query[toField] &&
              query[fromField] >
                query[toField]
            ) {
              context.addIssue({
                code:
                  z.ZodIssueCode
                    .custom,

                path: [
                  fromField
                ],

                message
              });
            }
          };

        validateRange(
          "date_from",
          "date_to",
          "date_from cannot be after date_to"
        );

        validateRange(
          "completed_date_from",
          "completed_date_to",
          "completed_date_from cannot be after completed_date_to"
        );

        validateRange(
          "cancelled_date_from",
          "cancelled_date_to",
          "cancelled_date_from cannot be after cancelled_date_to"
        );

        if (
          query.minimum_fare !==
            undefined &&
          query.maximum_fare !==
            undefined &&
          query.minimum_fare >
            query.maximum_fare
        ) {
          context.addIssue({
            code:
              z.ZodIssueCode
                .custom,

            path: [
              "minimum_fare"
            ],

            message:
              "minimum_fare cannot exceed maximum_fare"
          });
        }

        if (
          query
            .minimum_commission !==
            undefined &&
          query
            .maximum_commission !==
            undefined &&
          query
            .minimum_commission >
            query
              .maximum_commission
        ) {
          context.addIssue({
            code:
              z.ZodIssueCode
                .custom,

            path: [
              "minimum_commission"
            ],

            message:
              "minimum_commission cannot exceed maximum_commission"
          });
        }
      }
    );

/*
|--------------------------------------------------------------------------
| Params Schemas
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

const bookingIdAliasParamsSchema =
  z
    .object({
      id:
        positiveIntegerSchema(
          "Booking ID"
        )
    })
    .passthrough();

const bookingNumberParamsSchema =
  z
    .object({
      bookingNumber:
        requiredStringSchema(
          "Booking number",
          100
        )
    })
    .passthrough();

const dateParamsSchema =
  z
    .object({
      date:
        optionalDateSchema(
          "Date"
        )
          .refine(
            (value) =>
              value !==
                undefined,
            {
              message:
                "Date is required"
            }
          )
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Request Schemas
|--------------------------------------------------------------------------
*/

const bookingQuerySchema =
  z
    .object({
      query:
        bookingQueryObjectSchema
    })
    .passthrough();

const bookingIdQuerySchema =
  z
    .object({
      params:
        bookingIdParamsSchema,

      query:
        bookingQueryObjectSchema
          .optional()
          .default({})
    })
    .passthrough();

const bookingIdAliasQuerySchema =
  z
    .object({
      params:
        bookingIdAliasParamsSchema,

      query:
        bookingQueryObjectSchema
          .optional()
          .default({})
    })
    .passthrough();

const bookingNumberQuerySchema =
  z
    .object({
      params:
        bookingNumberParamsSchema,

      query:
        bookingQueryObjectSchema
          .optional()
          .default({})
    })
    .passthrough();

const dateQuerySchema =
  z
    .object({
      params:
        dateParamsSchema,

      query:
        bookingQueryObjectSchema
          .optional()
          .default({})
    })
    .passthrough();

/*
|--------------------------------------------------------------------------
| Specific Aliases
|--------------------------------------------------------------------------
| Separate exports route files ko readable aur future-proof rakhte hain.
|--------------------------------------------------------------------------
*/

const adminBookingListSchema =
  bookingQuerySchema;

const userBookingListSchema =
  bookingQuerySchema;

const vendorBookingListSchema =
  bookingQuerySchema;

const driverBookingListSchema =
  bookingQuerySchema;

const dashboardQuerySchema =
  bookingQuerySchema;

const reportQuerySchema =
  bookingQuerySchema;

const exportQuerySchema =
  bookingQuerySchema;

const bookingAuditSchema =
  bookingIdQuerySchema;

const bookingDetailsSchema =
  bookingIdQuerySchema;

const bookingNumberDetailsSchema =
  bookingNumberQuerySchema;

const bookingCountByDateSchema =
  dateQuerySchema;

/*
|--------------------------------------------------------------------------
| Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  bookingQueryObjectSchema,
  bookingQuerySchema,

  bookingIdParamsSchema,
  bookingIdAliasParamsSchema,
  bookingNumberParamsSchema,
  dateParamsSchema,

  bookingIdQuerySchema,
  bookingIdAliasQuerySchema,
  bookingNumberQuerySchema,
  dateQuerySchema,

  adminBookingListSchema,
  userBookingListSchema,
  vendorBookingListSchema,
  driverBookingListSchema,

  dashboardQuerySchema,
  reportQuerySchema,
  exportQuerySchema,

  bookingAuditSchema,
  bookingDetailsSchema,
  bookingNumberDetailsSchema,
  bookingCountByDateSchema
};
