"use strict";

const bookingQueryRepository = require(
  "../repositories/bookingQuery.repository"
);

/*
|--------------------------------------------------------------------------
| Booking Query Service
|--------------------------------------------------------------------------
| Read-only service layer for:
| - Admin booking queries
| - User-scoped booking queries
| - Vendor-scoped booking queries
| - Driver-scoped booking queries
| - Dashboard, reports, exports and audit views
|--------------------------------------------------------------------------
*/

class BookingQueryService {
  constructor(
    repository =
      bookingQueryRepository
  ) {
    this.repository =
      repository;
  }

  /*
  |--------------------------------------------------------------------------
  | Service Error
  |--------------------------------------------------------------------------
  */

  createError(
    message,
    statusCode = 400,
    code = "BOOKING_QUERY_ERROR"
  ) {
    const error =
      new Error(message);

    error.statusCode =
      statusCode;

    error.status =
      statusCode;

    error.code =
      code;

    error.isOperational =
      true;

    return error;
  }

  /*
  |--------------------------------------------------------------------------
  | Normalizers
  |--------------------------------------------------------------------------
  */

  normalizePositiveInteger(
    value,
    fieldName
  ) {
    const parsedValue =
      Number(value);

    if (
      !Number.isSafeInteger(
        parsedValue
      ) ||
      parsedValue <= 0
    ) {
      throw this.createError(
        `${fieldName} must be a valid positive integer`,
        400,
        "INVALID_IDENTIFIER"
      );
    }

    return parsedValue;
  }

  normalizeOptionalPositiveInteger(
    value,
    fieldName
  ) {
    if (
      value === undefined ||
      value === null ||
      value === ""
    ) {
      return undefined;
    }

    return this
      .normalizePositiveInteger(
        value,
        fieldName
      );
  }

  normalizeString(
    value,
    fieldName,
    {
      required = false,
      maxLength = 255
    } = {}
  ) {
    if (
      value === undefined ||
      value === null
    ) {
      if (required) {
        throw this.createError(
          `${fieldName} is required`,
          400,
          "REQUIRED_FIELD"
        );
      }

      return undefined;
    }

    const normalizedValue =
      String(value).trim();

    if (
      required &&
      !normalizedValue
    ) {
      throw this.createError(
        `${fieldName} is required`,
        400,
        "REQUIRED_FIELD"
      );
    }

    if (
      normalizedValue.length >
      maxLength
    ) {
      throw this.createError(
        `${fieldName} must not exceed ${maxLength} characters`,
        400,
        "INVALID_FIELD_LENGTH"
      );
    }

    return normalizedValue ||
      undefined;
  }

  normalizeBoolean(value) {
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

    return undefined;
  }

  normalizeDate(
    value,
    fieldName
  ) {
    if (
      value === undefined ||
      value === null ||
      value === ""
    ) {
      return undefined;
    }

    const normalizedValue =
      String(value).trim();

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(
        normalizedValue
      )
    ) {
      throw this.createError(
        `${fieldName} must use YYYY-MM-DD format`,
        400,
        "INVALID_DATE"
      );
    }

    const parsedDate =
      new Date(
        `${normalizedValue}T00:00:00.000Z`
      );

    if (
      Number.isNaN(
        parsedDate.getTime()
      ) ||
      parsedDate
        .toISOString()
        .slice(0, 10) !==
        normalizedValue
    ) {
      throw this.createError(
        `${fieldName} is not a valid date`,
        400,
        "INVALID_DATE"
      );
    }

    return normalizedValue;
  }

  normalizeNumber(
    value,
    fieldName,
    {
      minimum = 0
    } = {}
  ) {
    if (
      value === undefined ||
      value === null ||
      value === ""
    ) {
      return undefined;
    }

    const parsedValue =
      Number(value);

    if (
      !Number.isFinite(
        parsedValue
      ) ||
      parsedValue < minimum
    ) {
      throw this.createError(
        `${fieldName} must be a valid number greater than or equal to ${minimum}`,
        400,
        "INVALID_NUMBER"
      );
    }

    return parsedValue;
  }

  normalizeArray(value) {
    if (
      value === undefined ||
      value === null ||
      value === ""
    ) {
      return undefined;
    }

    const values =
      Array.isArray(value)
        ? value
        : String(value)
            .split(",");

    const normalizedValues =
      values
        .map((item) =>
          String(item).trim()
        )
        .filter(Boolean);

    return normalizedValues
      .length > 0
      ? normalizedValues
      : undefined;
  }

  normalizeIdArray(
    value,
    fieldName
  ) {
    const values =
      this.normalizeArray(value);

    if (!values) {
      return undefined;
    }

    return values.map(
      (item) =>
        this
          .normalizePositiveInteger(
            item,
            fieldName
          )
    );
  }

  normalizeFilters(
    filters = {}
  ) {
    const source =
      filters &&
      typeof filters === "object"
        ? filters
        : {};

    const normalized = {
      ...source
    };

    const idFields = [
      "booking_id",
      "user_id",
      "service_id",
      "vehicle_type_id",
      "from_city_id",
      "to_city_id",
      "airport_id",
      "vendor_id",
      "driver_id",
      "vehicle_id"
    ];

    for (
      const field of idFields
    ) {
      const value =
        this
          .normalizeOptionalPositiveInteger(
            source[field],
            field
          );

      if (
        value === undefined
      ) {
        delete normalized[field];
      } else {
        normalized[field] =
          value;
      }
    }

    const dateFields = [
      "date_from",
      "date_to",
      "completed_date_from",
      "completed_date_to",
      "cancelled_date_from",
      "cancelled_date_to"
    ];

    for (
      const field of dateFields
    ) {
      const value =
        this.normalizeDate(
          source[field],
          field
        );

      if (
        value === undefined
      ) {
        delete normalized[field];
      } else {
        normalized[field] =
          value;
      }
    }

    const numberFields = [
      "minimum_fare",
      "maximum_fare",
      "minimum_commission",
      "maximum_commission"
    ];

    for (
      const field of numberFields
    ) {
      const value =
        this.normalizeNumber(
          source[field],
          field
        );

      if (
        value === undefined
      ) {
        delete normalized[field];
      } else {
        normalized[field] =
          value;
      }
    }

    const booleanFields = [
      "include_deleted",
      "has_vendor",
      "has_driver",
      "has_vehicle"
    ];

    for (
      const field of booleanFields
    ) {
      const value =
        this.normalizeBoolean(
          source[field]
        );

      if (
        value === undefined
      ) {
        delete normalized[field];
      } else {
        normalized[field] =
          value;
      }
    }

    const stringFields = [
      "service_type",
      "airport_trip_type",
      "package_type",
      "status",
      "search",
      "sort_by",
      "sort_direction"
    ];

    for (
      const field of stringFields
    ) {
      const value =
        this.normalizeString(
          source[field],
          field,
          {
            maxLength:
              field === "search"
                ? 200
                : 100
          }
        );

      if (
        value === undefined
      ) {
        delete normalized[field];
      } else {
        normalized[field] =
          value;
      }
    }

    const statuses =
      this.normalizeArray(
        source.statuses
      );

    if (statuses) {
      normalized.statuses =
        statuses;
    } else {
      delete normalized.statuses;
    }

    const serviceTypes =
      this.normalizeArray(
        source.service_types
      );

    if (serviceTypes) {
      normalized.service_types =
        serviceTypes;
    } else {
      delete normalized
        .service_types;
    }

    const fromCityIds =
      this.normalizeIdArray(
        source.from_city_ids,
        "from_city_ids"
      );

    if (fromCityIds) {
      normalized.from_city_ids =
        fromCityIds;
    } else {
      delete normalized
        .from_city_ids;
    }

    const toCityIds =
      this.normalizeIdArray(
        source.to_city_ids,
        "to_city_ids"
      );

    if (toCityIds) {
      normalized.to_city_ids =
        toCityIds;
    } else {
      delete normalized
        .to_city_ids;
    }

    normalized.page =
      this
        .normalizeOptionalPositiveInteger(
          source.page,
          "page"
        ) || 1;

    normalized.limit =
      Math.min(
        this
          .normalizeOptionalPositiveInteger(
            source.limit,
            "limit"
          ) || 20,
        100
      );

    if (
      normalized.sort_direction
    ) {
      normalized.sort_direction =
        normalized
          .sort_direction
          .toUpperCase();

      if (
        ![
          "ASC",
          "DESC"
        ].includes(
          normalized
            .sort_direction
        )
      ) {
        throw this.createError(
          "sort_direction must be ASC or DESC",
          400,
          "INVALID_SORT_DIRECTION"
        );
      }
    }

    if (
      normalized.date_from &&
      normalized.date_to &&
      normalized.date_from >
        normalized.date_to
    ) {
      throw this.createError(
        "date_from must not be after date_to",
        400,
        "INVALID_DATE_RANGE"
      );
    }

    if (
      normalized
        .completed_date_from &&
      normalized
        .completed_date_to &&
      normalized
        .completed_date_from >
        normalized
          .completed_date_to
    ) {
      throw this.createError(
        "completed_date_from must not be after completed_date_to",
        400,
        "INVALID_DATE_RANGE"
      );
    }

    if (
      normalized
        .cancelled_date_from &&
      normalized
        .cancelled_date_to &&
      normalized
        .cancelled_date_from >
        normalized
          .cancelled_date_to
    ) {
      throw this.createError(
        "cancelled_date_from must not be after cancelled_date_to",
        400,
        "INVALID_DATE_RANGE"
      );
    }

    if (
      normalized.minimum_fare !==
        undefined &&
      normalized.maximum_fare !==
        undefined &&
      normalized.minimum_fare >
        normalized.maximum_fare
    ) {
      throw this.createError(
        "minimum_fare must not exceed maximum_fare",
        400,
        "INVALID_FARE_RANGE"
      );
    }

    if (
      normalized
        .minimum_commission !==
        undefined &&
      normalized
        .maximum_commission !==
        undefined &&
      normalized
        .minimum_commission >
        normalized
          .maximum_commission
    ) {
      throw this.createError(
        "minimum_commission must not exceed maximum_commission",
        400,
        "INVALID_COMMISSION_RANGE"
      );
    }

    return normalized;
  }

  normalizeListResult(result) {
    const rows =
      Array.isArray(
        result?.rows
      )
        ? result.rows
        : [];

    const pagination =
      result?.pagination || {};

    const page =
      Number(
        pagination.page || 1
      );

    const limit =
      Number(
        pagination.limit || 20
      );

    const total =
      Number(
        pagination.total || 0
      );

    const totalPages =
      Number(
        pagination.totalPages ??
        Math.ceil(
          total /
          Math.max(limit, 1)
        )
      );

    return {
      items: rows,

      pagination: {
        page,
        limit,
        total,
        totalPages,

        hasNextPage:
          page < totalPages,

        hasPreviousPage:
          page > 1
      }
    };
  }

  ensureFound(
    record,
    message =
      "Booking not found"
  ) {
    if (!record) {
      throw this.createError(
        message,
        404,
        "BOOKING_NOT_FOUND"
      );
    }

    return record;
  }

  /*
  |--------------------------------------------------------------------------
  | Admin Queries
  |--------------------------------------------------------------------------
  */

  async getAdminBookings(
    filters = {}
  ) {
    const result =
      await this.repository
        .getAdminBookings(
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async countAdminBookings(
    filters = {}
  ) {
    return this.repository
      .countAdminBookings(
        this.normalizeFilters(
          filters
        )
      );
  }

  async getAdminBookingById(
    bookingId,
    options = {}
  ) {
    const normalizedBookingId =
      this.normalizePositiveInteger(
        bookingId,
        "bookingId"
      );

    const booking =
      await this.repository
        .getAdminBookingById(
          normalizedBookingId,
          {
            includeDeleted:
              this.normalizeBoolean(
                options
                  .includeDeleted ??
                options
                  .include_deleted
              ) || false
          }
        );

    return this.ensureFound(
      booking
    );
  }

  /*
  |--------------------------------------------------------------------------
  | User Queries
  |--------------------------------------------------------------------------
  */

  async getUserBookings(
    userId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getUserBookings(
          this.normalizePositiveInteger(
            userId,
            "userId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getUserActiveBookings(
    userId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getUserActiveBookings(
          this.normalizePositiveInteger(
            userId,
            "userId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getUserCompletedBookings(
    userId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getUserCompletedBookings(
          this.normalizePositiveInteger(
            userId,
            "userId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getUserCancelledBookings(
    userId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getUserCancelledBookings(
          this.normalizePositiveInteger(
            userId,
            "userId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getUserExpiredBookings(
    userId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getUserExpiredBookings(
          this.normalizePositiveInteger(
            userId,
            "userId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getCurrentUserBooking(
    userId
  ) {
    return this.repository
      .getCurrentUserBooking(
        this.normalizePositiveInteger(
          userId,
          "userId"
        )
      );
  }

  async getUserBookingById({
    bookingId,
    userId
  }) {
    const booking =
      await this.repository
        .getUserBookingById({
          bookingId:
            this
              .normalizePositiveInteger(
                bookingId,
                "bookingId"
              ),

          userId:
            this
              .normalizePositiveInteger(
                userId,
                "userId"
              )
        });

    return this.ensureFound(
      booking
    );
  }

  async getUserBookingByNumber({
    bookingNumber,
    userId
  }) {
    const booking =
      await this.repository
        .getUserBookingByNumber({
          bookingNumber:
            this.normalizeString(
              bookingNumber,
              "bookingNumber",
              {
                required: true,
                maxLength: 100
              }
            ),

          userId:
            this
              .normalizePositiveInteger(
                userId,
                "userId"
              )
        });

    return this.ensureFound(
      booking
    );
  }

  async countUserBookings(
    userId,
    filters = {}
  ) {
    return this.repository
      .countUserBookings(
        this.normalizePositiveInteger(
          userId,
          "userId"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  async getUserBookingSummary(
    userId,
    filters = {}
  ) {
    return this.repository
      .getUserBookingSummary(
        this.normalizePositiveInteger(
          userId,
          "userId"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  async getUserServiceSummary(
    userId,
    filters = {}
  ) {
    return this.repository
      .getUserServiceSummary(
        this.normalizePositiveInteger(
          userId,
          "userId"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  /*
  |--------------------------------------------------------------------------
  | Vendor Queries
  |--------------------------------------------------------------------------
  */

  async getVendorBookings(
    vendorId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getVendorBookings(
          this.normalizePositiveInteger(
            vendorId,
            "vendorId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getVendorActiveBookings(
    vendorId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getVendorActiveBookings(
          this.normalizePositiveInteger(
            vendorId,
            "vendorId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getVendorWaitingForDriverBookings(
    vendorId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getVendorWaitingForDriverBookings(
          this.normalizePositiveInteger(
            vendorId,
            "vendorId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getVendorConfirmedBookings(
    vendorId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getVendorConfirmedBookings(
          this.normalizePositiveInteger(
            vendorId,
            "vendorId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getVendorCompletedBookings(
    vendorId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getVendorCompletedBookings(
          this.normalizePositiveInteger(
            vendorId,
            "vendorId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getVendorCancelledBookings(
    vendorId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getVendorCancelledBookings(
          this.normalizePositiveInteger(
            vendorId,
            "vendorId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getCurrentVendorBooking(
    vendorId
  ) {
    return this.repository
      .getCurrentVendorBooking(
        this.normalizePositiveInteger(
          vendorId,
          "vendorId"
        )
      );
  }

  async getVendorBookingById({
    bookingId,
    vendorId
  }) {
    const booking =
      await this.repository
        .getVendorBookingById({
          bookingId:
            this
              .normalizePositiveInteger(
                bookingId,
                "bookingId"
              ),

          vendorId:
            this
              .normalizePositiveInteger(
                vendorId,
                "vendorId"
              )
        });

    return this.ensureFound(
      booking
    );
  }

  async getVendorBookingByNumber({
    bookingNumber,
    vendorId
  }) {
    const booking =
      await this.repository
        .getVendorBookingByNumber({
          bookingNumber:
            this.normalizeString(
              bookingNumber,
              "bookingNumber",
              {
                required: true,
                maxLength: 100
              }
            ),

          vendorId:
            this
              .normalizePositiveInteger(
                vendorId,
                "vendorId"
              )
        });

    return this.ensureFound(
      booking
    );
  }

  async countVendorBookings(
    vendorId,
    filters = {}
  ) {
    return this.repository
      .countVendorBookings(
        this.normalizePositiveInteger(
          vendorId,
          "vendorId"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  async getVendorBookingSummary(
    vendorId,
    filters = {}
  ) {
    return this.repository
      .getVendorBookingSummary(
        this.normalizePositiveInteger(
          vendorId,
          "vendorId"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  async getVendorServiceSummary(
    vendorId,
    filters = {}
  ) {
    return this.repository
      .getVendorServiceSummary(
        this.normalizePositiveInteger(
          vendorId,
          "vendorId"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  async getVendorDriverSummary(
    vendorId,
    filters = {}
  ) {
    return this.repository
      .getVendorDriverSummary(
        this.normalizePositiveInteger(
          vendorId,
          "vendorId"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  async getVendorVehicleSummary(
    vendorId,
    filters = {}
  ) {
    return this.repository
      .getVendorVehicleSummary(
        this.normalizePositiveInteger(
          vendorId,
          "vendorId"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  /*
  |--------------------------------------------------------------------------
  | Driver Queries
  |--------------------------------------------------------------------------
  */

  async getDriverBookings(
    driverId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getDriverBookings(
          this.normalizePositiveInteger(
            driverId,
            "driverId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getDriverActiveBookings(
    driverId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getDriverActiveBookings(
          this.normalizePositiveInteger(
            driverId,
            "driverId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getDriverUpcomingBookings(
    driverId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getDriverUpcomingBookings(
          this.normalizePositiveInteger(
            driverId,
            "driverId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getDriverInProgressBookings(
    driverId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getDriverInProgressBookings(
          this.normalizePositiveInteger(
            driverId,
            "driverId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getDriverCompletedBookings(
    driverId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getDriverCompletedBookings(
          this.normalizePositiveInteger(
            driverId,
            "driverId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getDriverCancelledBookings(
    driverId,
    filters = {}
  ) {
    const result =
      await this.repository
        .getDriverCancelledBookings(
          this.normalizePositiveInteger(
            driverId,
            "driverId"
          ),
          this.normalizeFilters(
            filters
          )
        );

    return this
      .normalizeListResult(
        result
      );
  }

  async getCurrentDriverBooking(
    driverId
  ) {
    return this.repository
      .getCurrentDriverBooking(
        this.normalizePositiveInteger(
          driverId,
          "driverId"
        )
      );
  }

  async getDriverBookingById({
    bookingId,
    driverId
  }) {
    const booking =
      await this.repository
        .getDriverBookingById({
          bookingId:
            this
              .normalizePositiveInteger(
                bookingId,
                "bookingId"
              ),

          driverId:
            this
              .normalizePositiveInteger(
                driverId,
                "driverId"
              )
        });

    return this.ensureFound(
      booking
    );
  }

  async getDriverBookingByNumber({
    bookingNumber,
    driverId
  }) {
    const booking =
      await this.repository
        .getDriverBookingByNumber({
          bookingNumber:
            this.normalizeString(
              bookingNumber,
              "bookingNumber",
              {
                required: true,
                maxLength: 100
              }
            ),

          driverId:
            this
              .normalizePositiveInteger(
                driverId,
                "driverId"
              )
        });

    return this.ensureFound(
      booking
    );
  }

  async countDriverBookings(
    driverId,
    filters = {}
  ) {
    return this.repository
      .countDriverBookings(
        this.normalizePositiveInteger(
          driverId,
          "driverId"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  async getDriverBookingSummary(
    driverId,
    filters = {}
  ) {
    return this.repository
      .getDriverBookingSummary(
        this.normalizePositiveInteger(
          driverId,
          "driverId"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  async getDriverServiceSummary(
    driverId,
    filters = {}
  ) {
    return this.repository
      .getDriverServiceSummary(
        this.normalizePositiveInteger(
          driverId,
          "driverId"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  async getDriverDailySummary(
    driverId,
    filters = {}
  ) {
    return this.repository
      .getDriverDailySummary(
        this.normalizePositiveInteger(
          driverId,
          "driverId"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  /*
  |--------------------------------------------------------------------------
  | Admin Dashboard and Reports
  |--------------------------------------------------------------------------
  */

  async getDashboardOverview(
    filters = {}
  ) {
    return this.repository
      .getDashboardOverview(
        this.normalizeFilters(
          filters
        )
      );
  }

  async getStatusSummary(
    filters = {}
  ) {
    return this.repository
      .getStatusSummary(
        this.normalizeFilters(
          filters
        )
      );
  }

  async getServiceWiseSummary(
    filters = {}
  ) {
    return this.repository
      .getServiceWiseSummary(
        this.normalizeFilters(
          filters
        )
      );
  }

  async getCityWiseSummary(
    filters = {}
  ) {
    return this.repository
      .getCityWiseSummary(
        this.normalizeFilters(
          filters
        )
      );
  }

  async getRouteWiseSummary(
    filters = {}
  ) {
    return this.repository
      .getRouteWiseSummary(
        this.normalizeFilters(
          filters
        )
      );
  }

  async getVendorPerformanceSummary(
    filters = {}
  ) {
    return this.repository
      .getVendorPerformanceSummary(
        this.normalizeFilters(
          filters
        )
      );
  }

  async getDailyBookingTrend(
    filters = {}
  ) {
    return this.repository
      .getDailyBookingTrend(
        this.normalizeFilters(
          filters
        )
      );
  }

  async getMonthlyBookingTrend(
    filters = {}
  ) {
    return this.repository
      .getMonthlyBookingTrend(
        this.normalizeFilters(
          filters
        )
      );
  }

  async getFinancialSummary(
    filters = {}
  ) {
    return this.repository
      .getFinancialSummary(
        this.normalizeFilters(
          filters
        )
      );
  }

  /*
  |--------------------------------------------------------------------------
  | Operational Lists
  |--------------------------------------------------------------------------
  */

  async normalizeRepositoryListCall(
    methodName,
    filters = {}
  ) {
    const result =
      await this.repository[
        methodName
      ](
        this.normalizeFilters(
          filters
        )
      );

    if (
      result &&
      Array.isArray(result.rows) &&
      result.pagination
    ) {
      return this
        .normalizeListResult(
          result
        );
    }

    return result;
  }

  async getRecentBookings(
    filters = {}
  ) {
    return this
      .normalizeRepositoryListCall(
        "getRecentBookings",
        filters
      );
  }

  async getSearchingBookings(
    filters = {}
  ) {
    return this
      .normalizeRepositoryListCall(
        "getSearchingBookings",
        filters
      );
  }

  async getUnassignedBookings(
    filters = {}
  ) {
    return this
      .normalizeRepositoryListCall(
        "getUnassignedBookings",
        filters
      );
  }

  async getActiveRideBookings(
    filters = {}
  ) {
    return this
      .normalizeRepositoryListCall(
        "getActiveRideBookings",
        filters
      );
  }

  async getCompletedBookings(
    filters = {}
  ) {
    return this
      .normalizeRepositoryListCall(
        "getCompletedBookings",
        filters
      );
  }

  async getCancelledBookings(
    filters = {}
  ) {
    return this
      .normalizeRepositoryListCall(
        "getCancelledBookings",
        filters
      );
  }

  async getExpiredBookings(
    filters = {}
  ) {
    return this
      .normalizeRepositoryListCall(
        "getExpiredBookings",
        filters
      );
  }

  async getExpiryCandidates(
    filters = {}
  ) {
    return this
      .normalizeRepositoryListCall(
        "getExpiryCandidates",
        filters
      );
  }

  async getUrgentWaitingForDriverBookings(
    filters = {}
  ) {
    return this
      .normalizeRepositoryListCall(
        "getUrgentWaitingForDriverBookings",
        filters
      );
  }

  async getStaleActiveBookings(
    filters = {}
  ) {
    return this
      .normalizeRepositoryListCall(
        "getStaleActiveBookings",
        filters
      );
  }

  /*
  |--------------------------------------------------------------------------
  | Export and Reporting
  |--------------------------------------------------------------------------
  */

  async getBookingExportRows(
    filters = {}
  ) {
    return this.repository
      .getBookingExportRows(
        this.normalizeFilters(
          filters
        )
      );
  }

  async getCompactBookingExportRows(
    filters = {}
  ) {
    return this.repository
      .getCompactBookingExportRows(
        this.normalizeFilters(
          filters
        )
      );
  }

  async getBookingIdsForReport(
    filters = {}
  ) {
    const rows =
      await this.repository
        .getBookingIdsForReport(
          this.normalizeFilters(
            filters
          )
        );

    return Array.isArray(rows)
      ? rows.map((row) =>
          typeof row === "object"
            ? Number(
                row.booking_id ??
                row.id
              )
            : Number(row)
        ).filter(
          (id) =>
            Number.isSafeInteger(id) &&
            id > 0
        )
      : [];
  }

  /*
  |--------------------------------------------------------------------------
  | Booking Audit
  |--------------------------------------------------------------------------
  */

  async getBookingTimeline(
    bookingId
  ) {
    return this.repository
      .getBookingTimeline(
        this.normalizePositiveInteger(
          bookingId,
          "bookingId"
        )
      );
  }

  async getBookingVendorResponses(
    bookingId
  ) {
    return this.repository
      .getBookingVendorResponses(
        this.normalizePositiveInteger(
          bookingId,
          "bookingId"
        )
      );
  }

  async getBookingAssignmentHistory(
    bookingId
  ) {
    return this.repository
      .getBookingAssignmentHistory(
        this.normalizePositiveInteger(
          bookingId,
          "bookingId"
        )
      );
  }

  async getFullBookingAudit(
    bookingId
  ) {
    const normalizedBookingId =
      this.normalizePositiveInteger(
        bookingId,
        "bookingId"
      );

    const result =
      await this.repository
        .getFullBookingAudit(
          normalizedBookingId
        );

    return this.ensureFound(
      result
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Date Counts and Today Summary
  |--------------------------------------------------------------------------
  */

  async getBookingCountByDate(
    date,
    filters = {}
  ) {
    return this.repository
      .getBookingCountByDate(
        this.normalizeDate(
          date,
          "date"
        ),
        this.normalizeFilters(
          filters
        )
      );
  }

  async getTodaySummary(
    filters = {}
  ) {
    return this.repository
      .getTodaySummary(
        this.normalizeFilters(
          filters
        )
      );
  }
}

const bookingQueryService =
  new BookingQueryService();

module.exports =
  bookingQueryService;

module.exports
  .BookingQueryService =
  BookingQueryService;
