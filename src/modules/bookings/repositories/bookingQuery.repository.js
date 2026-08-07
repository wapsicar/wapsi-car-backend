const BaseRepository = require(
  "../../../core/repositories/BaseRepository"
);

const QueryBuilder = require(
  "../../../core/query/queryBuilder"
);

/*
|--------------------------------------------------------------------------
| Booking Query Repository
|--------------------------------------------------------------------------
| Sirf read/list/report queries ke liye.
|
| Is repository mein:
| - Booking create/update nahi hogi
| - Wallet transaction nahi hogi
| - Vendor acceptance nahi hogi
| - Status update nahi hoga
|--------------------------------------------------------------------------
*/

class BookingQueryRepository extends BaseRepository {
  constructor(connection = null) {
    super(connection);
  }

  /*
  |--------------------------------------------------------------------------
  | Allowed Booking Fields
  |--------------------------------------------------------------------------
  */

  static getAllowedFilterFields() {
    return [
      "id",
      "booking_number",
      "user_id",
      "service_id",
      "service_type",
      "vehicle_type_id",
      "from_city_id",
      "to_city_id",
      "airport_id",
      "airport_trip_type",
      "vendor_id",
      "driver_id",
      "vehicle_id",
      "status",
      "package_type",
      "created_at",
      "updated_at",
      "expires_at"
    ];
  }

  /*
  |--------------------------------------------------------------------------
  | Allowed Sort Fields
  |--------------------------------------------------------------------------
  */

  static getAllowedSortFields() {
    return [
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
  }

  /*
  |--------------------------------------------------------------------------
  | Normalize Positive Integer
  |--------------------------------------------------------------------------
  */

  normalizePositiveInteger(
    value,
    fallback = null
  ) {
    if (
      value === undefined ||
      value === null ||
      value === ""
    ) {
      return fallback;
    }

    const parsedValue = Number(value);

    if (
      !Number.isInteger(parsedValue) ||
      parsedValue <= 0
    ) {
      return fallback;
    }

    return parsedValue;
  }

  /*
  |--------------------------------------------------------------------------
  | Normalize String
  |--------------------------------------------------------------------------
  */

  normalizeString(
    value,
    fallback = null
  ) {
    if (
      typeof value !== "string"
    ) {
      return fallback;
    }

    const normalizedValue =
      value.trim();

    return normalizedValue ||
      fallback;
  }

  /*
  |--------------------------------------------------------------------------
  | Normalize Array
  |--------------------------------------------------------------------------
  */

  normalizeArray(value) {
    if (Array.isArray(value)) {
      return value
        .map((item) => {
          if (
            typeof item === "string"
          ) {
            return item.trim();
          }

          return item;
        })
        .filter(
          (item) =>
            item !== undefined &&
            item !== null &&
            item !== ""
        );
    }

    if (
      typeof value === "string" &&
      value.trim()
    ) {
      return value
        .split(",")
        .map((item) =>
          item.trim()
        )
        .filter(Boolean);
    }

    return [];
  }

  /*
  |--------------------------------------------------------------------------
  | Pagination
  |--------------------------------------------------------------------------
  */

  normalizePagination({
    page = 1,
    limit = 20
  } = {}) {
    const normalizedPage =
      Math.max(
        Number(page) || 1,
        1
      );

    const normalizedLimit =
      Math.min(
        Math.max(
          Number(limit) || 20,
          1
        ),
        100
      );

    return {
      page: normalizedPage,
      limit: normalizedLimit,
      offset:
        (
          normalizedPage - 1
        ) * normalizedLimit
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Base Booking Select
  |--------------------------------------------------------------------------
  */

  getBaseSelect() {
    return `
      SELECT
        b.id,
        b.booking_number,

        b.user_id,
        b.service_id,
        b.service_type,
        b.vehicle_type_id,

        b.from_city_id,
        b.to_city_id,

        b.airport_id,
        b.airport_trip_type,

        b.pickup_address,
        b.pickup_latitude,
        b.pickup_longitude,

        b.drop_address,
        b.drop_latitude,
        b.drop_longitude,

        b.rental_hours,
        b.package_type,

        b.passengers,
        b.luggage,
        b.flight_number,

        b.user_offered_fare,
        b.final_fare,

        b.vendor_id,
        b.driver_id,
        b.vehicle_id,

        b.commission_type,
        b.commission_percentage,
        b.commission_amount,

        b.status,
        b.expires_at,
        b.accepted_at,
        b.confirmed_at,
        b.driver_on_the_way_at,
        b.driver_arrived_at,
        b.started_at,
        b.completed_at,
        b.cancelled_at,
        b.cancellation_reason,

        b.notes,
        b.created_at,
        b.updated_at,

        u.full_name
          AS user_name,

        u.mobile
          AS user_mobile,

        u.email
          AS user_email,

        u.profile_image_url
          AS user_profile_image_url,

        u.status
          AS user_status,

        s.service_key,
        s.service_name,

        vt.vehicle_name
          AS vehicle_type_name,

        vt.seating_capacity
          AS vehicle_type_seating_capacity,

        fc.city_name
          AS from_city_name,

        fc.province_name
          AS from_province_name,

        tc.city_name
          AS to_city_name,

        tc.province_name
          AS to_province_name,

        ap.airport_name,
        ap.airport_code,

        v.vendor_name,

        v.owner_name
          AS vendor_owner_name,

        v.mobile
          AS vendor_mobile,

        v.email
          AS vendor_email,

        v.logo_url
          AS vendor_logo_url,

        v.status
          AS vendor_status,

        d.full_name
          AS driver_name,

        d.mobile
          AS driver_mobile,

        d.profile_image_url
          AS driver_profile_image_url,

        d.status
          AS driver_status,

        d.availability_status
          AS driver_availability_status,

        vh.make
          AS vehicle_make,

        vh.model
          AS vehicle_model,

        vh.model_year
          AS vehicle_model_year,

        vh.registration_number,

        vh.color
          AS vehicle_color,

        vh.seating_capacity
          AS vehicle_seating_capacity,

        vh.ac_status
          AS vehicle_ac_status,

        vh.status
          AS vehicle_status,

        vh.availability_status
          AS vehicle_availability_status

      FROM bookings b

      INNER JOIN users u
        ON u.id = b.user_id

      INNER JOIN services s
        ON s.id = b.service_id

      INNER JOIN vehicle_types vt
        ON vt.id = b.vehicle_type_id

      LEFT JOIN cities fc
        ON fc.id = b.from_city_id

      LEFT JOIN cities tc
        ON tc.id = b.to_city_id

      LEFT JOIN airports ap
        ON ap.id = b.airport_id

      LEFT JOIN vendors v
        ON v.id = b.vendor_id

      LEFT JOIN drivers d
        ON d.id = b.driver_id

      LEFT JOIN vehicles vh
        ON vh.id = b.vehicle_id
    `;
  }

  /*
  |--------------------------------------------------------------------------
  | Base Count Select
  |--------------------------------------------------------------------------
  */

  getBaseCountSelect() {
    return `
      SELECT
        COUNT(DISTINCT b.id)
          AS total

      FROM bookings b

      INNER JOIN users u
        ON u.id = b.user_id

      INNER JOIN services s
        ON s.id = b.service_id

      INNER JOIN vehicle_types vt
        ON vt.id = b.vehicle_type_id

      LEFT JOIN cities fc
        ON fc.id = b.from_city_id

      LEFT JOIN cities tc
        ON tc.id = b.to_city_id

      LEFT JOIN airports ap
        ON ap.id = b.airport_id

      LEFT JOIN vendors v
        ON v.id = b.vendor_id

      LEFT JOIN drivers d
        ON d.id = b.driver_id

      LEFT JOIN vehicles vh
        ON vh.id = b.vehicle_id
    `;
  }

  /*
  |--------------------------------------------------------------------------
  | Build Common Filters
  |--------------------------------------------------------------------------
  */

  buildCommonFilters(
    filters = {},
    {
      includeDeleted = false,
      includePagination = true,
      includeOrderBy = true
    } = {}
  ) {
    const builder =
      new QueryBuilder({
        tableAlias: "b",

        allowedFields:
          BookingQueryRepository
            .getAllowedFilterFields(),

        allowedSortFields:
          BookingQueryRepository
            .getAllowedSortFields(),

        defaultSortField:
          "created_at",

        defaultSortDirection:
          "DESC"
      });

    /*
    |--------------------------------------------------------------------------
    | Soft Delete
    |--------------------------------------------------------------------------
    */

    if (!includeDeleted) {
      builder.whereNull(
        "deleted_at"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Direct Filters
    |--------------------------------------------------------------------------
    */

    builder
      .where(
        "id",
        this.normalizePositiveInteger(
          filters.booking_id
        )
      )
      .where(
        "user_id",
        this.normalizePositiveInteger(
          filters.user_id
        )
      )
      .where(
        "service_id",
        this.normalizePositiveInteger(
          filters.service_id
        )
      )
      .where(
        "service_type",
        this.normalizeString(
          filters.service_type
        )
      )
      .where(
        "vehicle_type_id",
        this.normalizePositiveInteger(
          filters.vehicle_type_id
        )
      )
      .where(
        "from_city_id",
        this.normalizePositiveInteger(
          filters.from_city_id
        )
      )
      .where(
        "to_city_id",
        this.normalizePositiveInteger(
          filters.to_city_id
        )
      )
      .where(
        "airport_id",
        this.normalizePositiveInteger(
          filters.airport_id
        )
      )
      .where(
        "airport_trip_type",
        this.normalizeString(
          filters.airport_trip_type
        )
      )
      .where(
        "vendor_id",
        this.normalizePositiveInteger(
          filters.vendor_id
        )
      )
      .where(
        "driver_id",
        this.normalizePositiveInteger(
          filters.driver_id
        )
      )
      .where(
        "vehicle_id",
        this.normalizePositiveInteger(
          filters.vehicle_id
        )
      )
      .where(
        "package_type",
        this.normalizeString(
          filters.package_type
        )
      );

    /*
    |--------------------------------------------------------------------------
    | Status Filters
    |--------------------------------------------------------------------------
    */

    const statuses =
      this.normalizeArray(
        filters.statuses ||
        filters.status
      );

    if (statuses.length === 1) {
      builder.where(
        "status",
        statuses[0]
      );
    }

    if (statuses.length > 1) {
      builder.whereIn(
        "status",
        statuses
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Service Type Multiple Filter
    |--------------------------------------------------------------------------
    */

    const serviceTypes =
      this.normalizeArray(
        filters.service_types
      );

    if (
      serviceTypes.length > 0
    ) {
      builder.whereIn(
        "service_type",
        serviceTypes
      );
    }

    /*
    |--------------------------------------------------------------------------
    | City Multiple Filters
    |--------------------------------------------------------------------------
    */

    const fromCityIds =
      this.normalizeArray(
        filters.from_city_ids
      )
        .map(Number)
        .filter(
          (id) =>
            Number.isInteger(id) &&
            id > 0
        );

    if (
      fromCityIds.length > 0
    ) {
      builder.whereIn(
        "from_city_id",
        fromCityIds
      );
    }

    const toCityIds =
      this.normalizeArray(
        filters.to_city_ids
      )
        .map(Number)
        .filter(
          (id) =>
            Number.isInteger(id) &&
            id > 0
        );

    if (
      toCityIds.length > 0
    ) {
      builder.whereIn(
        "to_city_id",
        toCityIds
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Date Filters
    |--------------------------------------------------------------------------
    */

    builder.whereDateRange(
      "created_at",
      filters.date_from,
      filters.date_to,
      {
        useDateFunction: true
      }
    );

    if (
      filters.completed_date_from ||
      filters.completed_date_to
    ) {
      builder.whereDateRange(
        "completed_at",
        filters.completed_date_from,
        filters.completed_date_to,
        {
          useDateFunction: true
        }
      );
    }

    if (
      filters.cancelled_date_from ||
      filters.cancelled_date_to
    ) {
      builder.whereDateRange(
        "cancelled_at",
        filters.cancelled_date_from,
        filters.cancelled_date_to,
        {
          useDateFunction: true
        }
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Fare Filters
    |--------------------------------------------------------------------------
    */

    if (
      filters.minimum_fare !==
        undefined &&
      filters.maximum_fare !==
        undefined
    ) {
      builder.whereBetween(
        "final_fare",
        Number(
          filters.minimum_fare
        ),
        Number(
          filters.maximum_fare
        )
      );
    } else {
      builder
        .whereGreaterThanOrEqual(
          "final_fare",
          filters.minimum_fare
        )
        .whereLessThanOrEqual(
          "final_fare",
          filters.maximum_fare
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Commission Filters
    |--------------------------------------------------------------------------
    */

    builder
      .whereGreaterThanOrEqual(
        "commission_amount",
        filters.minimum_commission
      )
      .whereLessThanOrEqual(
        "commission_amount",
        filters.maximum_commission
      );

    /*
    |--------------------------------------------------------------------------
    | Assignment Filters
    |--------------------------------------------------------------------------
    */

    if (
      filters.has_vendor === true ||
      filters.has_vendor === "true" ||
      filters.has_vendor === 1 ||
      filters.has_vendor === "1"
    ) {
      builder.whereNotNull(
        "vendor_id"
      );
    }

    if (
      filters.has_vendor === false ||
      filters.has_vendor === "false" ||
      filters.has_vendor === 0 ||
      filters.has_vendor === "0"
    ) {
      builder.whereNull(
        "vendor_id"
      );
    }

    if (
      filters.has_driver === true ||
      filters.has_driver === "true" ||
      filters.has_driver === 1 ||
      filters.has_driver === "1"
    ) {
      builder.whereNotNull(
        "driver_id"
      );
    }

    if (
      filters.has_driver === false ||
      filters.has_driver === "false" ||
      filters.has_driver === 0 ||
      filters.has_driver === "0"
    ) {
      builder.whereNull(
        "driver_id"
      );
    }

    if (
      filters.has_vehicle === true ||
      filters.has_vehicle === "true" ||
      filters.has_vehicle === 1 ||
      filters.has_vehicle === "1"
    ) {
      builder.whereNotNull(
        "vehicle_id"
      );
    }

    if (
      filters.has_vehicle === false ||
      filters.has_vehicle === "false" ||
      filters.has_vehicle === 0 ||
      filters.has_vehicle === "0"
    ) {
      builder.whereNull(
        "vehicle_id"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Search
    |--------------------------------------------------------------------------
    */

    const search =
      this.normalizeString(
        filters.search
      );

    if (search) {
      const searchValue =
        `%${search}%`;

      builder.whereRaw(
        `
          (
            b.booking_number LIKE ?

            OR u.full_name LIKE ?

            OR u.mobile LIKE ?

            OR u.email LIKE ?

            OR v.vendor_name LIKE ?

            OR v.owner_name LIKE ?

            OR v.mobile LIKE ?

            OR d.full_name LIKE ?

            OR d.mobile LIKE ?

            OR vh.registration_number LIKE ?

            OR vh.make LIKE ?

            OR vh.model LIKE ?

            OR fc.city_name LIKE ?

            OR tc.city_name LIKE ?

            OR ap.airport_name LIKE ?
          )
        `,
        [
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue
        ]
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Sorting
    |--------------------------------------------------------------------------
    */

    if (includeOrderBy) {
      builder.orderBy(
        this.normalizeString(
          filters.sort_by,
          "created_at"
        ),
        this.normalizeString(
          filters.sort_direction,
          "DESC"
        )
      );

      /*
      |--------------------------------------------------------------------------
      | Stable Secondary Sort
      |--------------------------------------------------------------------------
      */

      builder.orderByRaw(
        "b.id DESC"
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Pagination
    |--------------------------------------------------------------------------
    */

    if (includePagination) {
      const pagination =
        this.normalizePagination({
          page: filters.page,
          limit: filters.limit
        });

      builder.paginate(
        pagination.page,
        pagination.limit
      );
    }

    return builder;
  }

  /*
  |--------------------------------------------------------------------------
  | Get Admin Booking List
  |--------------------------------------------------------------------------
  */

  async getAdminBookings(
    filters = {}
  ) {
    const pagination =
      this.normalizePagination({
        page: filters.page,
        limit: filters.limit
      });

    const dataBuilder =
      this.buildCommonFilters(
        filters,
        {
          includeDeleted:
            filters.include_deleted ===
              true ||
            filters.include_deleted ===
              "true",

          includePagination: true,
          includeOrderBy: true
        }
      );

    const countBuilder =
      this.buildCommonFilters(
        filters,
        {
          includeDeleted:
            filters.include_deleted ===
              true ||
            filters.include_deleted ===
              "true",

          includePagination: false,
          includeOrderBy: false
        }
      );

    const dataQuery =
      dataBuilder.build();

    const countQuery =
      countBuilder.build();

    const [rows, countResult] =
      await Promise.all([
        this.queryMany(
          `
            ${this.getBaseSelect()}

            ${dataQuery.sql}
          `,
          dataQuery.values
        ),

        this.queryOne(
          `
            ${this.getBaseCountSelect()}

            ${countQuery.whereSql}
          `,
          countQuery.whereValues
        )
      ]);

    const total = Number(
      countResult?.total || 0
    );

    return {
      rows,

      pagination: {
        page:
          pagination.page,

        limit:
          pagination.limit,

        total,

        totalPages:
          Math.ceil(
            total /
            pagination.limit
          )
      }
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Count Admin Bookings
  |--------------------------------------------------------------------------
  */

  async countAdminBookings(
    filters = {}
  ) {
    const builder =
      this.buildCommonFilters(
        filters,
        {
          includeDeleted:
            filters.include_deleted ===
              true ||
            filters.include_deleted ===
              "true",

          includePagination: false,
          includeOrderBy: false
        }
      );

    const query =
      builder.build();

    const row =
      await this.queryOne(
        `
          ${this.getBaseCountSelect()}

          ${query.whereSql}
        `,
        query.whereValues
      );

    return Number(
      row?.total || 0
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Booking Details for Admin
  |--------------------------------------------------------------------------
  */

  async getAdminBookingById(
    bookingId,
    {
      includeDeleted = false
    } = {}
  ) {
    const builder =
      new QueryBuilder({
        tableAlias: "b",

        allowedFields:
          BookingQueryRepository
            .getAllowedFilterFields()
      });

    builder.where(
      "id",
      bookingId
    );

    if (!includeDeleted) {
      builder.whereNull(
        "deleted_at"
      );
    }

    const query =
      builder.build();

    const rows =
      await this.queryMany(
        `
          ${this.getBaseSelect()}

          ${query.whereSql}

          LIMIT 1
        `,
        query.whereValues
      );

    return rows[0] || null;
  }

    /*
  |--------------------------------------------------------------------------
  | Get User Bookings
  |--------------------------------------------------------------------------
  */

  async getUserBookings(
    userId,
    filters = {}
  ) {
    const normalizedUserId =
      this.normalizePositiveInteger(
        userId
      );

    if (!normalizedUserId) {
      throw new Error(
        "Valid user ID is required"
      );
    }

    const scopedFilters = {
      ...filters,
      user_id: normalizedUserId
    };

    const pagination =
      this.normalizePagination({
        page: scopedFilters.page,
        limit: scopedFilters.limit
      });

    const dataBuilder =
      this.buildCommonFilters(
        scopedFilters,
        {
          includeDeleted: false,
          includePagination: true,
          includeOrderBy: true
        }
      );

    const countBuilder =
      this.buildCommonFilters(
        scopedFilters,
        {
          includeDeleted: false,
          includePagination: false,
          includeOrderBy: false
        }
      );

    const dataQuery =
      dataBuilder.build();

    const countQuery =
      countBuilder.build();

    const [rows, countResult] =
      await Promise.all([
        this.queryMany(
          `
            ${this.getBaseSelect()}

            ${dataQuery.sql}
          `,
          dataQuery.values
        ),

        this.queryOne(
          `
            ${this.getBaseCountSelect()}

            ${countQuery.whereSql}
          `,
          countQuery.whereValues
        )
      ]);

    const total = Number(
      countResult?.total || 0
    );

    return {
      rows,

      pagination: {
        page:
          pagination.page,

        limit:
          pagination.limit,

        total,

        totalPages:
          Math.ceil(
            total /
            pagination.limit
          )
      }
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Get User Active Bookings
  |--------------------------------------------------------------------------
  */

  async getUserActiveBookings(
    userId,
    filters = {}
  ) {
    return this.getUserBookings(
      userId,
      {
        ...filters,

        statuses: [
          "searching_vendor",
          "counter_offer_pending",
          "vendor_accepted",
          "waiting_for_driver",
          "confirmed",
          "driver_on_the_way",
          "driver_arrived",
          "ride_started"
        ]
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get User Completed Bookings
  |--------------------------------------------------------------------------
  */

  async getUserCompletedBookings(
    userId,
    filters = {}
  ) {
    return this.getUserBookings(
      userId,
      {
        ...filters,
        status: "ride_completed"
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get User Cancelled Bookings
  |--------------------------------------------------------------------------
  */

  async getUserCancelledBookings(
    userId,
    filters = {}
  ) {
    return this.getUserBookings(
      userId,
      {
        ...filters,

        statuses: [
          "cancelled_by_user",
          "cancelled_by_vendor",
          "cancelled_by_admin"
        ]
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get User Expired Bookings
  |--------------------------------------------------------------------------
  */

  async getUserExpiredBookings(
    userId,
    filters = {}
  ) {
    return this.getUserBookings(
      userId,
      {
        ...filters,
        status: "expired"
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Current User Booking
  |--------------------------------------------------------------------------
  | User ki latest active booking return karega.
  |--------------------------------------------------------------------------
  */

  async getCurrentUserBooking(
    userId
  ) {
    const normalizedUserId =
      this.normalizePositiveInteger(
        userId
      );

    if (!normalizedUserId) {
      throw new Error(
        "Valid user ID is required"
      );
    }

    const activeStatuses = [
      "searching_vendor",
      "counter_offer_pending",
      "vendor_accepted",
      "waiting_for_driver",
      "confirmed",
      "driver_on_the_way",
      "driver_arrived",
      "ride_started"
    ];

    const placeholders =
      activeStatuses
        .map(() => "?")
        .join(", ");

    const rows =
      await this.queryMany(
        `
          ${this.getBaseSelect()}

          WHERE b.user_id = ?

            AND b.status IN (
              ${placeholders}
            )

            AND b.deleted_at IS NULL

          ORDER BY
            b.created_at DESC,
            b.id DESC

          LIMIT 1
        `,
        [
          normalizedUserId,
          ...activeStatuses
        ]
      );

    return rows[0] || null;
  }

  /*
  |--------------------------------------------------------------------------
  | Get User Booking by ID
  |--------------------------------------------------------------------------
  | User sirf apni booking access kar sakega.
  |--------------------------------------------------------------------------
  */

  async getUserBookingById(
    {
      bookingId,
      userId
    }
  ) {
    const normalizedBookingId =
      this.normalizePositiveInteger(
        bookingId
      );

    const normalizedUserId =
      this.normalizePositiveInteger(
        userId
      );

    if (!normalizedBookingId) {
      throw new Error(
        "Valid booking ID is required"
      );
    }

    if (!normalizedUserId) {
      throw new Error(
        "Valid user ID is required"
      );
    }

    const rows =
      await this.queryMany(
        `
          ${this.getBaseSelect()}

          WHERE b.id = ?

            AND b.user_id = ?

            AND b.deleted_at IS NULL

          LIMIT 1
        `,
        [
          normalizedBookingId,
          normalizedUserId
        ]
      );

    return rows[0] || null;
  }

  /*
  |--------------------------------------------------------------------------
  | Get User Booking by Number
  |--------------------------------------------------------------------------
  */

  async getUserBookingByNumber(
    {
      bookingNumber,
      userId
    }
  ) {
    const normalizedBookingNumber =
      this.normalizeString(
        bookingNumber
      );

    const normalizedUserId =
      this.normalizePositiveInteger(
        userId
      );

    if (!normalizedBookingNumber) {
      throw new Error(
        "Valid booking number is required"
      );
    }

    if (!normalizedUserId) {
      throw new Error(
        "Valid user ID is required"
      );
    }

    const rows =
      await this.queryMany(
        `
          ${this.getBaseSelect()}

          WHERE b.booking_number = ?

            AND b.user_id = ?

            AND b.deleted_at IS NULL

          LIMIT 1
        `,
        [
          normalizedBookingNumber,
          normalizedUserId
        ]
      );

    return rows[0] || null;
  }

  /*
  |--------------------------------------------------------------------------
  | Count User Bookings
  |--------------------------------------------------------------------------
  */

  async countUserBookings(
    userId,
    filters = {}
  ) {
    const normalizedUserId =
      this.normalizePositiveInteger(
        userId
      );

    if (!normalizedUserId) {
      throw new Error(
        "Valid user ID is required"
      );
    }

    const builder =
      this.buildCommonFilters(
        {
          ...filters,
          user_id: normalizedUserId
        },
        {
          includeDeleted: false,
          includePagination: false,
          includeOrderBy: false
        }
      );

    const query =
      builder.build();

    const row =
      await this.queryOne(
        `
          ${this.getBaseCountSelect()}

          ${query.whereSql}
        `,
        query.whereValues
      );

    return Number(
      row?.total || 0
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get User Booking Summary
  |--------------------------------------------------------------------------
  */

  async getUserBookingSummary(
    userId,
    filters = {}
  ) {
    const normalizedUserId =
      this.normalizePositiveInteger(
        userId
      );

    if (!normalizedUserId) {
      throw new Error(
        "Valid user ID is required"
      );
    }

    const dateFrom =
      this.normalizeString(
        filters.date_from
      );

    const dateTo =
      this.normalizeString(
        filters.date_to
      );

    const conditions = [
      "b.user_id = ?",
      "b.deleted_at IS NULL"
    ];

    const values = [
      normalizedUserId
    ];

    if (dateFrom) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(dateFrom);
    }

    if (dateTo) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(dateTo);
    }

    const row =
      await this.queryOne(
        `
          SELECT
            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'searching_vendor',
                  'counter_offer_pending',
                  'vendor_accepted',
                  'waiting_for_driver',
                  'confirmed',
                  'driver_on_the_way',
                  'driver_arrived',
                  'ride_started'
                )
                THEN 1
                ELSE 0
              END
            ) AS active_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'expired'
                THEN 1
                ELSE 0
              END
            ) AS expired_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_booking_value,

            MAX(b.created_at)
              AS latest_booking_at

          FROM bookings b

          WHERE
            ${conditions.join(
              "\nAND "
            )}
        `,
        values
      );

    return {
      total_bookings:
        Number(
          row?.total_bookings || 0
        ),

      active_bookings:
        Number(
          row?.active_bookings || 0
        ),

      completed_bookings:
        Number(
          row?.completed_bookings || 0
        ),

      cancelled_bookings:
        Number(
          row?.cancelled_bookings || 0
        ),

      expired_bookings:
        Number(
          row?.expired_bookings || 0
        ),

      completed_booking_value:
        Number(
          row?.completed_booking_value || 0
        ),

      latest_booking_at:
        row?.latest_booking_at ||
        null
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Get User Service-Wise Summary
  |--------------------------------------------------------------------------
  */

  async getUserServiceSummary(
    userId,
    filters = {}
  ) {
    const normalizedUserId =
      this.normalizePositiveInteger(
        userId
      );

    if (!normalizedUserId) {
      throw new Error(
        "Valid user ID is required"
      );
    }

    const conditions = [
      "b.user_id = ?",
      "b.deleted_at IS NULL"
    ];

    const values = [
      normalizedUserId
    ];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            b.service_type,

            s.service_name,

            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_booking_value

          FROM bookings b

          INNER JOIN services s
            ON s.id = b.service_id

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            b.service_type,
            s.service_name

          ORDER BY
            total_bookings DESC,
            b.service_type ASC
        `,
        values
      );

    return rows.map(
      (row) => ({
        service_type:
          row.service_type,

        service_name:
          row.service_name,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        completed_bookings:
          Number(
            row.completed_bookings ||
            0
          ),

        cancelled_bookings:
          Number(
            row.cancelled_bookings ||
            0
          ),

        completed_booking_value:
          Number(
            row.completed_booking_value ||
            0
          )
      })
    );
  }

    /*
  |--------------------------------------------------------------------------
  | Get Vendor Bookings
  |--------------------------------------------------------------------------
  */

  async getVendorBookings(
    vendorId,
    filters = {}
  ) {
    const normalizedVendorId =
      this.normalizePositiveInteger(
        vendorId
      );

    if (!normalizedVendorId) {
      throw new Error(
        "Valid vendor ID is required"
      );
    }

    const scopedFilters = {
      ...filters,
      vendor_id:
        normalizedVendorId
    };

    const pagination =
      this.normalizePagination({
        page: scopedFilters.page,
        limit: scopedFilters.limit
      });

    const dataBuilder =
      this.buildCommonFilters(
        scopedFilters,
        {
          includeDeleted: false,
          includePagination: true,
          includeOrderBy: true
        }
      );

    const countBuilder =
      this.buildCommonFilters(
        scopedFilters,
        {
          includeDeleted: false,
          includePagination: false,
          includeOrderBy: false
        }
      );

    const dataQuery =
      dataBuilder.build();

    const countQuery =
      countBuilder.build();

    const [rows, countResult] =
      await Promise.all([
        this.queryMany(
          `
            ${this.getBaseSelect()}

            ${dataQuery.sql}
          `,
          dataQuery.values
        ),

        this.queryOne(
          `
            ${this.getBaseCountSelect()}

            ${countQuery.whereSql}
          `,
          countQuery.whereValues
        )
      ]);

    const total = Number(
      countResult?.total || 0
    );

    return {
      rows,

      pagination: {
        page:
          pagination.page,

        limit:
          pagination.limit,

        total,

        totalPages:
          Math.ceil(
            total /
            pagination.limit
          )
      }
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Get Vendor Active Bookings
  |--------------------------------------------------------------------------
  */

  async getVendorActiveBookings(
    vendorId,
    filters = {}
  ) {
    return this.getVendorBookings(
      vendorId,
      {
        ...filters,

        statuses: [
          "vendor_accepted",
          "waiting_for_driver",
          "confirmed",
          "driver_on_the_way",
          "driver_arrived",
          "ride_started"
        ]
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Vendor Waiting for Driver Bookings
  |--------------------------------------------------------------------------
  */

  async getVendorWaitingForDriverBookings(
    vendorId,
    filters = {}
  ) {
    return this.getVendorBookings(
      vendorId,
      {
        ...filters,

        statuses: [
          "vendor_accepted",
          "waiting_for_driver"
        ]
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Vendor Confirmed Bookings
  |--------------------------------------------------------------------------
  */

  async getVendorConfirmedBookings(
    vendorId,
    filters = {}
  ) {
    return this.getVendorBookings(
      vendorId,
      {
        ...filters,

        statuses: [
          "confirmed",
          "driver_on_the_way",
          "driver_arrived",
          "ride_started"
        ]
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Vendor Completed Bookings
  |--------------------------------------------------------------------------
  */

  async getVendorCompletedBookings(
    vendorId,
    filters = {}
  ) {
    return this.getVendorBookings(
      vendorId,
      {
        ...filters,
        status: "ride_completed"
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Vendor Cancelled Bookings
  |--------------------------------------------------------------------------
  */

  async getVendorCancelledBookings(
    vendorId,
    filters = {}
  ) {
    return this.getVendorBookings(
      vendorId,
      {
        ...filters,

        statuses: [
          "cancelled_by_user",
          "cancelled_by_vendor",
          "cancelled_by_admin"
        ]
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Current Vendor Booking
  |--------------------------------------------------------------------------
  */

  async getCurrentVendorBooking(
    vendorId
  ) {
    const normalizedVendorId =
      this.normalizePositiveInteger(
        vendorId
      );

    if (!normalizedVendorId) {
      throw new Error(
        "Valid vendor ID is required"
      );
    }

    const activeStatuses = [
      "vendor_accepted",
      "waiting_for_driver",
      "confirmed",
      "driver_on_the_way",
      "driver_arrived",
      "ride_started"
    ];

    const placeholders =
      activeStatuses
        .map(() => "?")
        .join(", ");

    const rows =
      await this.queryMany(
        `
          ${this.getBaseSelect()}

          WHERE b.vendor_id = ?

            AND b.status IN (
              ${placeholders}
            )

            AND b.deleted_at IS NULL

          ORDER BY
            b.created_at DESC,
            b.id DESC

          LIMIT 1
        `,
        [
          normalizedVendorId,
          ...activeStatuses
        ]
      );

    return rows[0] || null;
  }

  /*
  |--------------------------------------------------------------------------
  | Get Vendor Booking by ID
  |--------------------------------------------------------------------------
  */

  async getVendorBookingById(
    {
      bookingId,
      vendorId
    }
  ) {
    const normalizedBookingId =
      this.normalizePositiveInteger(
        bookingId
      );

    const normalizedVendorId =
      this.normalizePositiveInteger(
        vendorId
      );

    if (!normalizedBookingId) {
      throw new Error(
        "Valid booking ID is required"
      );
    }

    if (!normalizedVendorId) {
      throw new Error(
        "Valid vendor ID is required"
      );
    }

    const rows =
      await this.queryMany(
        `
          ${this.getBaseSelect()}

          WHERE b.id = ?

            AND b.vendor_id = ?

            AND b.deleted_at IS NULL

          LIMIT 1
        `,
        [
          normalizedBookingId,
          normalizedVendorId
        ]
      );

    return rows[0] || null;
  }

  /*
  |--------------------------------------------------------------------------
  | Get Vendor Booking by Number
  |--------------------------------------------------------------------------
  */

  async getVendorBookingByNumber(
    {
      bookingNumber,
      vendorId
    }
  ) {
    const normalizedBookingNumber =
      this.normalizeString(
        bookingNumber
      );

    const normalizedVendorId =
      this.normalizePositiveInteger(
        vendorId
      );

    if (!normalizedBookingNumber) {
      throw new Error(
        "Valid booking number is required"
      );
    }

    if (!normalizedVendorId) {
      throw new Error(
        "Valid vendor ID is required"
      );
    }

    const rows =
      await this.queryMany(
        `
          ${this.getBaseSelect()}

          WHERE b.booking_number = ?

            AND b.vendor_id = ?

            AND b.deleted_at IS NULL

          LIMIT 1
        `,
        [
          normalizedBookingNumber,
          normalizedVendorId
        ]
      );

    return rows[0] || null;
  }

  /*
  |--------------------------------------------------------------------------
  | Count Vendor Bookings
  |--------------------------------------------------------------------------
  */

  async countVendorBookings(
    vendorId,
    filters = {}
  ) {
    const normalizedVendorId =
      this.normalizePositiveInteger(
        vendorId
      );

    if (!normalizedVendorId) {
      throw new Error(
        "Valid vendor ID is required"
      );
    }

    const builder =
      this.buildCommonFilters(
        {
          ...filters,
          vendor_id:
            normalizedVendorId
        },
        {
          includeDeleted: false,
          includePagination: false,
          includeOrderBy: false
        }
      );

    const query =
      builder.build();

    const row =
      await this.queryOne(
        `
          ${this.getBaseCountSelect()}

          ${query.whereSql}
        `,
        query.whereValues
      );

    return Number(
      row?.total || 0
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Vendor Booking Summary
  |--------------------------------------------------------------------------
  */

  async getVendorBookingSummary(
    vendorId,
    filters = {}
  ) {
    const normalizedVendorId =
      this.normalizePositiveInteger(
        vendorId
      );

    if (!normalizedVendorId) {
      throw new Error(
        "Valid vendor ID is required"
      );
    }

    const conditions = [
      "b.vendor_id = ?",
      "b.deleted_at IS NULL"
    ];

    const values = [
      normalizedVendorId
    ];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    const row =
      await this.queryOne(
        `
          SELECT
            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'vendor_accepted',
                  'waiting_for_driver',
                  'confirmed',
                  'driver_on_the_way',
                  'driver_arrived',
                  'ride_started'
                )
                THEN 1
                ELSE 0
              END
            ) AS active_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'vendor_accepted',
                  'waiting_for_driver'
                )
                THEN 1
                ELSE 0
              END
            ) AS waiting_for_driver_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.commission_amount
                  ELSE 0
                END
              ),
              0
            ) AS total_commission_deducted,

            MAX(b.created_at)
              AS latest_booking_at

          FROM bookings b

          WHERE
            ${conditions.join(
              "\nAND "
            )}
        `,
        values
      );

    return {
      total_bookings:
        Number(
          row?.total_bookings || 0
        ),

      active_bookings:
        Number(
          row?.active_bookings || 0
        ),

      waiting_for_driver_bookings:
        Number(
          row?.waiting_for_driver_bookings ||
          0
        ),

      completed_bookings:
        Number(
          row?.completed_bookings || 0
        ),

      cancelled_bookings:
        Number(
          row?.cancelled_bookings || 0
        ),

      completed_fare_value:
        Number(
          row?.completed_fare_value ||
          0
        ),

      total_commission_deducted:
        Number(
          row?.total_commission_deducted ||
          0
        ),

      latest_booking_at:
        row?.latest_booking_at ||
        null
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Get Vendor Service-Wise Summary
  |--------------------------------------------------------------------------
  */

  async getVendorServiceSummary(
    vendorId,
    filters = {}
  ) {
    const normalizedVendorId =
      this.normalizePositiveInteger(
        vendorId
      );

    if (!normalizedVendorId) {
      throw new Error(
        "Valid vendor ID is required"
      );
    }

    const conditions = [
      "b.vendor_id = ?",
      "b.deleted_at IS NULL"
    ];

    const values = [
      normalizedVendorId
    ];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            b.service_type,
            s.service_name,

            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.commission_amount
                  ELSE 0
                END
              ),
              0
            ) AS commission_value

          FROM bookings b

          INNER JOIN services s
            ON s.id = b.service_id

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            b.service_type,
            s.service_name

          ORDER BY
            total_bookings DESC,
            b.service_type ASC
        `,
        values
      );

    return rows.map(
      (row) => ({
        service_type:
          row.service_type,

        service_name:
          row.service_name,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        completed_bookings:
          Number(
            row.completed_bookings || 0
          ),

        cancelled_bookings:
          Number(
            row.cancelled_bookings || 0
          ),

        completed_fare_value:
          Number(
            row.completed_fare_value ||
            0
          ),

        commission_value:
          Number(
            row.commission_value || 0
          )
      })
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Vendor Driver-Wise Booking Summary
  |--------------------------------------------------------------------------
  */

  async getVendorDriverSummary(
    vendorId,
    filters = {}
  ) {
    const normalizedVendorId =
      this.normalizePositiveInteger(
        vendorId
      );

    if (!normalizedVendorId) {
      throw new Error(
        "Valid vendor ID is required"
      );
    }

    const conditions = [
      "b.vendor_id = ?",
      "b.driver_id IS NOT NULL",
      "b.deleted_at IS NULL"
    ];

    const values = [
      normalizedVendorId
    ];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            b.driver_id,

            d.full_name
              AS driver_name,

            d.mobile
              AS driver_mobile,

            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value

          FROM bookings b

          INNER JOIN drivers d
            ON d.id = b.driver_id

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            b.driver_id,
            d.full_name,
            d.mobile

          ORDER BY
            completed_bookings DESC,
            total_bookings DESC,
            d.full_name ASC
        `,
        values
      );

    return rows.map(
      (row) => ({
        driver_id:
          Number(row.driver_id),

        driver_name:
          row.driver_name,

        driver_mobile:
          row.driver_mobile,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        completed_bookings:
          Number(
            row.completed_bookings || 0
          ),

        cancelled_bookings:
          Number(
            row.cancelled_bookings || 0
          ),

        completed_fare_value:
          Number(
            row.completed_fare_value ||
            0
          )
      })
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Vendor Vehicle-Wise Booking Summary
  |--------------------------------------------------------------------------
  */

  async getVendorVehicleSummary(
    vendorId,
    filters = {}
  ) {
    const normalizedVendorId =
      this.normalizePositiveInteger(
        vendorId
      );

    if (!normalizedVendorId) {
      throw new Error(
        "Valid vendor ID is required"
      );
    }

    const conditions = [
      "b.vendor_id = ?",
      "b.vehicle_id IS NOT NULL",
      "b.deleted_at IS NULL"
    ];

    const values = [
      normalizedVendorId
    ];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            b.vehicle_id,

            vh.registration_number,

            vh.make,
            vh.model,
            vh.model_year,
            vh.color,

            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value

          FROM bookings b

          INNER JOIN vehicles vh
            ON vh.id = b.vehicle_id

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            b.vehicle_id,
            vh.registration_number,
            vh.make,
            vh.model,
            vh.model_year,
            vh.color

          ORDER BY
            completed_bookings DESC,
            total_bookings DESC,
            vh.registration_number ASC
        `,
        values
      );

    return rows.map(
      (row) => ({
        vehicle_id:
          Number(row.vehicle_id),

        registration_number:
          row.registration_number,

        make:
          row.make,

        model:
          row.model,

        model_year:
          row.model_year,

        color:
          row.color,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        completed_bookings:
          Number(
            row.completed_bookings || 0
          ),

        cancelled_bookings:
          Number(
            row.cancelled_bookings || 0
          ),

        completed_fare_value:
          Number(
            row.completed_fare_value ||
            0
          )
      })
    );
  }

    /*
  |--------------------------------------------------------------------------
  | Get Driver Bookings
  |--------------------------------------------------------------------------
  */

  async getDriverBookings(
    driverId,
    filters = {}
  ) {
    const normalizedDriverId =
      this.normalizePositiveInteger(
        driverId
      );

    if (!normalizedDriverId) {
      throw new Error(
        "Valid driver ID is required"
      );
    }

    const scopedFilters = {
      ...filters,
      driver_id:
        normalizedDriverId
    };

    const pagination =
      this.normalizePagination({
        page: scopedFilters.page,
        limit: scopedFilters.limit
      });

    const dataBuilder =
      this.buildCommonFilters(
        scopedFilters,
        {
          includeDeleted: false,
          includePagination: true,
          includeOrderBy: true
        }
      );

    const countBuilder =
      this.buildCommonFilters(
        scopedFilters,
        {
          includeDeleted: false,
          includePagination: false,
          includeOrderBy: false
        }
      );

    const dataQuery =
      dataBuilder.build();

    const countQuery =
      countBuilder.build();

    const [rows, countResult] =
      await Promise.all([
        this.queryMany(
          `
            ${this.getBaseSelect()}

            ${dataQuery.sql}
          `,
          dataQuery.values
        ),

        this.queryOne(
          `
            ${this.getBaseCountSelect()}

            ${countQuery.whereSql}
          `,
          countQuery.whereValues
        )
      ]);

    const total = Number(
      countResult?.total || 0
    );

    return {
      rows,

      pagination: {
        page:
          pagination.page,

        limit:
          pagination.limit,

        total,

        totalPages:
          Math.ceil(
            total /
            pagination.limit
          )
      }
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Get Driver Active Bookings
  |--------------------------------------------------------------------------
  */

  async getDriverActiveBookings(
    driverId,
    filters = {}
  ) {
    return this.getDriverBookings(
      driverId,
      {
        ...filters,

        statuses: [
          "confirmed",
          "driver_on_the_way",
          "driver_arrived",
          "ride_started"
        ]
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Driver Upcoming Bookings
  |--------------------------------------------------------------------------
  */

  async getDriverUpcomingBookings(
    driverId,
    filters = {}
  ) {
    return this.getDriverBookings(
      driverId,
      {
        ...filters,

        statuses: [
          "confirmed",
          "driver_on_the_way"
        ]
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Driver In-Progress Bookings
  |--------------------------------------------------------------------------
  */

  async getDriverInProgressBookings(
    driverId,
    filters = {}
  ) {
    return this.getDriverBookings(
      driverId,
      {
        ...filters,

        statuses: [
          "driver_arrived",
          "ride_started"
        ]
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Driver Completed Bookings
  |--------------------------------------------------------------------------
  */

  async getDriverCompletedBookings(
    driverId,
    filters = {}
  ) {
    return this.getDriverBookings(
      driverId,
      {
        ...filters,
        status: "ride_completed"
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Driver Cancelled Bookings
  |--------------------------------------------------------------------------
  */

  async getDriverCancelledBookings(
    driverId,
    filters = {}
  ) {
    return this.getDriverBookings(
      driverId,
      {
        ...filters,

        statuses: [
          "cancelled_by_user",
          "cancelled_by_vendor",
          "cancelled_by_admin"
        ]
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Current Driver Booking
  |--------------------------------------------------------------------------
  */

  async getCurrentDriverBooking(
    driverId
  ) {
    const normalizedDriverId =
      this.normalizePositiveInteger(
        driverId
      );

    if (!normalizedDriverId) {
      throw new Error(
        "Valid driver ID is required"
      );
    }

    const activeStatuses = [
      "confirmed",
      "driver_on_the_way",
      "driver_arrived",
      "ride_started"
    ];

    const placeholders =
      activeStatuses
        .map(() => "?")
        .join(", ");

    const rows =
      await this.queryMany(
        `
          ${this.getBaseSelect()}

          WHERE b.driver_id = ?

            AND b.status IN (
              ${placeholders}
            )

            AND b.deleted_at IS NULL

          ORDER BY
            b.created_at DESC,
            b.id DESC

          LIMIT 1
        `,
        [
          normalizedDriverId,
          ...activeStatuses
        ]
      );

    return rows[0] || null;
  }

  /*
  |--------------------------------------------------------------------------
  | Get Driver Booking by ID
  |--------------------------------------------------------------------------
  | Driver sirf apni assigned booking access kar sakega.
  |--------------------------------------------------------------------------
  */

  async getDriverBookingById(
    {
      bookingId,
      driverId
    }
  ) {
    const normalizedBookingId =
      this.normalizePositiveInteger(
        bookingId
      );

    const normalizedDriverId =
      this.normalizePositiveInteger(
        driverId
      );

    if (!normalizedBookingId) {
      throw new Error(
        "Valid booking ID is required"
      );
    }

    if (!normalizedDriverId) {
      throw new Error(
        "Valid driver ID is required"
      );
    }

    const rows =
      await this.queryMany(
        `
          ${this.getBaseSelect()}

          WHERE b.id = ?

            AND b.driver_id = ?

            AND b.deleted_at IS NULL

          LIMIT 1
        `,
        [
          normalizedBookingId,
          normalizedDriverId
        ]
      );

    return rows[0] || null;
  }

  /*
  |--------------------------------------------------------------------------
  | Get Driver Booking by Number
  |--------------------------------------------------------------------------
  */

  async getDriverBookingByNumber(
    {
      bookingNumber,
      driverId
    }
  ) {
    const normalizedBookingNumber =
      this.normalizeString(
        bookingNumber
      );

    const normalizedDriverId =
      this.normalizePositiveInteger(
        driverId
      );

    if (!normalizedBookingNumber) {
      throw new Error(
        "Valid booking number is required"
      );
    }

    if (!normalizedDriverId) {
      throw new Error(
        "Valid driver ID is required"
      );
    }

    const rows =
      await this.queryMany(
        `
          ${this.getBaseSelect()}

          WHERE b.booking_number = ?

            AND b.driver_id = ?

            AND b.deleted_at IS NULL

          LIMIT 1
        `,
        [
          normalizedBookingNumber,
          normalizedDriverId
        ]
      );

    return rows[0] || null;
  }

  /*
  |--------------------------------------------------------------------------
  | Count Driver Bookings
  |--------------------------------------------------------------------------
  */

  async countDriverBookings(
    driverId,
    filters = {}
  ) {
    const normalizedDriverId =
      this.normalizePositiveInteger(
        driverId
      );

    if (!normalizedDriverId) {
      throw new Error(
        "Valid driver ID is required"
      );
    }

    const builder =
      this.buildCommonFilters(
        {
          ...filters,
          driver_id:
            normalizedDriverId
        },
        {
          includeDeleted: false,
          includePagination: false,
          includeOrderBy: false
        }
      );

    const query =
      builder.build();

    const row =
      await this.queryOne(
        `
          ${this.getBaseCountSelect()}

          ${query.whereSql}
        `,
        query.whereValues
      );

    return Number(
      row?.total || 0
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Driver Booking Summary
  |--------------------------------------------------------------------------
  */

  async getDriverBookingSummary(
    driverId,
    filters = {}
  ) {
    const normalizedDriverId =
      this.normalizePositiveInteger(
        driverId
      );

    if (!normalizedDriverId) {
      throw new Error(
        "Valid driver ID is required"
      );
    }

    const conditions = [
      "b.driver_id = ?",
      "b.deleted_at IS NULL"
    ];

    const values = [
      normalizedDriverId
    ];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    const row =
      await this.queryOne(
        `
          SELECT
            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'confirmed',
                  'driver_on_the_way',
                  'driver_arrived',
                  'ride_started'
                )
                THEN 1
                ELSE 0
              END
            ) AS active_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_started'
                THEN 1
                ELSE 0
              END
            ) AS in_progress_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value,

            MAX(b.created_at)
              AS latest_booking_at

          FROM bookings b

          WHERE
            ${conditions.join(
              "\nAND "
            )}
        `,
        values
      );

    return {
      total_bookings:
        Number(
          row?.total_bookings || 0
        ),

      active_bookings:
        Number(
          row?.active_bookings || 0
        ),

      in_progress_bookings:
        Number(
          row?.in_progress_bookings ||
          0
        ),

      completed_bookings:
        Number(
          row?.completed_bookings || 0
        ),

      cancelled_bookings:
        Number(
          row?.cancelled_bookings || 0
        ),

      completed_fare_value:
        Number(
          row?.completed_fare_value ||
          0
        ),

      latest_booking_at:
        row?.latest_booking_at ||
        null
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Get Driver Service-Wise Summary
  |--------------------------------------------------------------------------
  */

  async getDriverServiceSummary(
    driverId,
    filters = {}
  ) {
    const normalizedDriverId =
      this.normalizePositiveInteger(
        driverId
      );

    if (!normalizedDriverId) {
      throw new Error(
        "Valid driver ID is required"
      );
    }

    const conditions = [
      "b.driver_id = ?",
      "b.deleted_at IS NULL"
    ];

    const values = [
      normalizedDriverId
    ];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            b.service_type,
            s.service_name,

            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value

          FROM bookings b

          INNER JOIN services s
            ON s.id = b.service_id

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            b.service_type,
            s.service_name

          ORDER BY
            total_bookings DESC,
            b.service_type ASC
        `,
        values
      );

    return rows.map(
      (row) => ({
        service_type:
          row.service_type,

        service_name:
          row.service_name,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        completed_bookings:
          Number(
            row.completed_bookings || 0
          ),

        cancelled_bookings:
          Number(
            row.cancelled_bookings || 0
          ),

        completed_fare_value:
          Number(
            row.completed_fare_value ||
            0
          )
      })
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Driver Daily Summary
  |--------------------------------------------------------------------------
  */

  async getDriverDailySummary(
    driverId,
    filters = {}
  ) {
    const normalizedDriverId =
      this.normalizePositiveInteger(
        driverId
      );

    if (!normalizedDriverId) {
      throw new Error(
        "Valid driver ID is required"
      );
    }

    const conditions = [
      "b.driver_id = ?",
      "b.deleted_at IS NULL"
    ];

    const values = [
      normalizedDriverId
    ];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            DATE(b.created_at)
              AS booking_date,

            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value

          FROM bookings b

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            DATE(b.created_at)

          ORDER BY
            booking_date DESC
        `,
        values
      );

    return rows.map(
      (row) => ({
        booking_date:
          row.booking_date,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        completed_bookings:
          Number(
            row.completed_bookings || 0
          ),

        cancelled_bookings:
          Number(
            row.cancelled_bookings || 0
          ),

        completed_fare_value:
          Number(
            row.completed_fare_value ||
            0
          )
      })
    );
  }
    /*
  |--------------------------------------------------------------------------
  | Admin Dashboard Overview
  |--------------------------------------------------------------------------
  */

  async getDashboardOverview(
    filters = {}
  ) {
    const conditions = [
      "b.deleted_at IS NULL"
    ];

    const values = [];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    if (filters.service_type) {
      conditions.push(
        "b.service_type = ?"
      );

      values.push(
        filters.service_type
      );
    }

    if (filters.vendor_id) {
      conditions.push(
        "b.vendor_id = ?"
      );

      values.push(
        Number(filters.vendor_id)
      );
    }

    if (filters.from_city_id) {
      conditions.push(
        "b.from_city_id = ?"
      );

      values.push(
        Number(
          filters.from_city_id
        )
      );
    }

    const row =
      await this.queryOne(
        `
          SELECT
            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'searching_vendor',
                  'counter_offer_pending'
                )
                THEN 1
                ELSE 0
              END
            ) AS searching_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'vendor_accepted',
                  'waiting_for_driver'
                )
                THEN 1
                ELSE 0
              END
            ) AS awaiting_assignment_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'confirmed',
                  'driver_on_the_way',
                  'driver_arrived',
                  'ride_started'
                )
                THEN 1
                ELSE 0
              END
            ) AS active_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'expired'
                THEN 1
                ELSE 0
              END
            ) AS expired_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.commission_amount
                  ELSE 0
                END
              ),
              0
            ) AS completed_commission_value,

            COALESCE(
              AVG(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE NULL
                END
              ),
              0
            ) AS average_completed_fare,

            MAX(b.created_at)
              AS latest_booking_at

          FROM bookings b

          WHERE
            ${conditions.join(
              "\nAND "
            )}
        `,
        values
      );

    return {
      total_bookings:
        Number(
          row?.total_bookings || 0
        ),

      searching_bookings:
        Number(
          row?.searching_bookings ||
          0
        ),

      awaiting_assignment_bookings:
        Number(
          row
            ?.awaiting_assignment_bookings ||
          0
        ),

      active_bookings:
        Number(
          row?.active_bookings || 0
        ),

      completed_bookings:
        Number(
          row?.completed_bookings || 0
        ),

      cancelled_bookings:
        Number(
          row?.cancelled_bookings || 0
        ),

      expired_bookings:
        Number(
          row?.expired_bookings || 0
        ),

      completed_fare_value:
        Number(
          row?.completed_fare_value ||
          0
        ),

      completed_commission_value:
        Number(
          row
            ?.completed_commission_value ||
          0
        ),

      average_completed_fare:
        Number(
          row?.average_completed_fare ||
          0
        ),

      latest_booking_at:
        row?.latest_booking_at ||
        null
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Booking Status Summary
  |--------------------------------------------------------------------------
  */

  async getStatusSummary(
    filters = {}
  ) {
    const conditions = [
      "b.deleted_at IS NULL"
    ];

    const values = [];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    if (filters.service_type) {
      conditions.push(
        "b.service_type = ?"
      );

      values.push(
        filters.service_type
      );
    }

    if (filters.vendor_id) {
      conditions.push(
        "b.vendor_id = ?"
      );

      values.push(
        Number(filters.vendor_id)
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            b.status,

            COUNT(*) AS total_bookings,

            COALESCE(
              SUM(b.final_fare),
              0
            ) AS total_fare,

            COALESCE(
              SUM(b.commission_amount),
              0
            ) AS total_commission

          FROM bookings b

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            b.status

          ORDER BY
            total_bookings DESC,
            b.status ASC
        `,
        values
      );

    return rows.map(
      (row) => ({
        status:
          row.status,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        total_fare:
          Number(
            row.total_fare || 0
          ),

        total_commission:
          Number(
            row.total_commission || 0
          )
      })
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Service-Wise Booking Summary
  |--------------------------------------------------------------------------
  */

  async getServiceWiseSummary(
    filters = {}
  ) {
    const conditions = [
      "b.deleted_at IS NULL"
    ];

    const values = [];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    if (filters.vendor_id) {
      conditions.push(
        "b.vendor_id = ?"
      );

      values.push(
        Number(filters.vendor_id)
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            b.service_type,

            s.service_name,

            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'expired'
                THEN 1
                ELSE 0
              END
            ) AS expired_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.commission_amount
                  ELSE 0
                END
              ),
              0
            ) AS completed_commission_value

          FROM bookings b

          INNER JOIN services s
            ON s.id = b.service_id

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            b.service_type,
            s.service_name

          ORDER BY
            total_bookings DESC,
            b.service_type ASC
        `,
        values
      );

    return rows.map(
      (row) => ({
        service_type:
          row.service_type,

        service_name:
          row.service_name,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        completed_bookings:
          Number(
            row.completed_bookings || 0
          ),

        cancelled_bookings:
          Number(
            row.cancelled_bookings || 0
          ),

        expired_bookings:
          Number(
            row.expired_bookings || 0
          ),

        completed_fare_value:
          Number(
            row.completed_fare_value ||
            0
          ),

        completed_commission_value:
          Number(
            row
              .completed_commission_value ||
            0
          )
      })
    );
  }

  /*
  |--------------------------------------------------------------------------
  | City-Wise Booking Summary
  |--------------------------------------------------------------------------
  */

  async getCityWiseSummary(
    filters = {}
  ) {
    const conditions = [
      "b.deleted_at IS NULL",
      "b.from_city_id IS NOT NULL"
    ];

    const values = [];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    if (filters.service_type) {
      conditions.push(
        "b.service_type = ?"
      );

      values.push(
        filters.service_type
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            b.from_city_id
              AS city_id,

            c.city_name,
            c.province_name,

            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.commission_amount
                  ELSE 0
                END
              ),
              0
            ) AS completed_commission_value

          FROM bookings b

          INNER JOIN cities c
            ON c.id = b.from_city_id

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            b.from_city_id,
            c.city_name,
            c.province_name

          ORDER BY
            total_bookings DESC,
            c.city_name ASC
        `,
        values
      );

    return rows.map(
      (row) => ({
        city_id:
          Number(row.city_id),

        city_name:
          row.city_name,

        province_name:
          row.province_name,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        completed_bookings:
          Number(
            row.completed_bookings || 0
          ),

        cancelled_bookings:
          Number(
            row.cancelled_bookings || 0
          ),

        completed_fare_value:
          Number(
            row.completed_fare_value ||
            0
          ),

        completed_commission_value:
          Number(
            row
              .completed_commission_value ||
            0
          )
      })
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Route-Wise Summary
  |--------------------------------------------------------------------------
  */

  async getRouteWiseSummary(
    filters = {}
  ) {
    const conditions = [
      "b.deleted_at IS NULL",
      "b.from_city_id IS NOT NULL",
      "b.to_city_id IS NOT NULL"
    ];

    const values = [];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    if (filters.service_type) {
      conditions.push(
        "b.service_type = ?"
      );

      values.push(
        filters.service_type
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            b.from_city_id,
            fc.city_name
              AS from_city_name,

            b.to_city_id,
            tc.city_name
              AS to_city_name,

            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value

          FROM bookings b

          INNER JOIN cities fc
            ON fc.id = b.from_city_id

          INNER JOIN cities tc
            ON tc.id = b.to_city_id

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            b.from_city_id,
            fc.city_name,
            b.to_city_id,
            tc.city_name

          ORDER BY
            total_bookings DESC,
            fc.city_name ASC,
            tc.city_name ASC
        `,
        values
      );

    return rows.map(
      (row) => ({
        from_city_id:
          Number(row.from_city_id),

        from_city_name:
          row.from_city_name,

        to_city_id:
          Number(row.to_city_id),

        to_city_name:
          row.to_city_name,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        completed_bookings:
          Number(
            row.completed_bookings || 0
          ),

        completed_fare_value:
          Number(
            row.completed_fare_value ||
            0
          )
      })
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Vendor Performance Summary
  |--------------------------------------------------------------------------
  */

  async getVendorPerformanceSummary(
    filters = {}
  ) {
    const conditions = [
      "b.vendor_id IS NOT NULL",
      "b.deleted_at IS NULL"
    ];

    const values = [];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    if (filters.service_type) {
      conditions.push(
        "b.service_type = ?"
      );

      values.push(
        filters.service_type
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            b.vendor_id,

            v.vendor_name,
            v.owner_name,
            v.mobile,

            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_vendor',
                  'cancelled_by_admin',
                  'cancelled_by_user'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.commission_amount
                  ELSE 0
                END
              ),
              0
            ) AS total_commission,

            ROUND(
              (
                SUM(
                  CASE
                    WHEN b.status =
                      'ride_completed'
                    THEN 1
                    ELSE 0
                  END
                ) /
                NULLIF(
                  COUNT(*),
                  0
                )
              ) * 100,
              2
            ) AS completion_percentage

          FROM bookings b

          INNER JOIN vendors v
            ON v.id = b.vendor_id

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            b.vendor_id,
            v.vendor_name,
            v.owner_name,
            v.mobile

          ORDER BY
            completed_bookings DESC,
            total_bookings DESC,
            v.vendor_name ASC
        `,
        values
      );

    return rows.map(
      (row) => ({
        vendor_id:
          Number(row.vendor_id),

        vendor_name:
          row.vendor_name,

        owner_name:
          row.owner_name,

        mobile:
          row.mobile,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        completed_bookings:
          Number(
            row.completed_bookings || 0
          ),

        cancelled_bookings:
          Number(
            row.cancelled_bookings || 0
          ),

        completed_fare_value:
          Number(
            row.completed_fare_value ||
            0
          ),

        total_commission:
          Number(
            row.total_commission || 0
          ),

        completion_percentage:
          Number(
            row.completion_percentage ||
            0
          )
      })
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Daily Booking Trend
  |--------------------------------------------------------------------------
  */

  async getDailyBookingTrend(
    filters = {}
  ) {
    const conditions = [
      "b.deleted_at IS NULL"
    ];

    const values = [];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    if (filters.service_type) {
      conditions.push(
        "b.service_type = ?"
      );

      values.push(
        filters.service_type
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            DATE(b.created_at)
              AS booking_date,

            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'expired'
                THEN 1
                ELSE 0
              END
            ) AS expired_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.commission_amount
                  ELSE 0
                END
              ),
              0
            ) AS completed_commission_value

          FROM bookings b

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            DATE(b.created_at)

          ORDER BY
            booking_date ASC
        `,
        values
      );

    return rows.map(
      (row) => ({
        booking_date:
          row.booking_date,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        completed_bookings:
          Number(
            row.completed_bookings || 0
          ),

        cancelled_bookings:
          Number(
            row.cancelled_bookings || 0
          ),

        expired_bookings:
          Number(
            row.expired_bookings || 0
          ),

        completed_fare_value:
          Number(
            row.completed_fare_value ||
            0
          ),

        completed_commission_value:
          Number(
            row
              .completed_commission_value ||
            0
          )
      })
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Monthly Booking Trend
  |--------------------------------------------------------------------------
  */

  async getMonthlyBookingTrend(
    filters = {}
  ) {
    const conditions = [
      "b.deleted_at IS NULL"
    ];

    const values = [];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    const rows =
      await this.queryMany(
        `
          SELECT
            DATE_FORMAT(
              b.created_at,
              '%Y-%m'
            ) AS booking_month,

            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.commission_amount
                  ELSE 0
                END
              ),
              0
            ) AS completed_commission_value

          FROM bookings b

          WHERE
            ${conditions.join(
              "\nAND "
            )}

          GROUP BY
            DATE_FORMAT(
              b.created_at,
              '%Y-%m'
            )

          ORDER BY
            booking_month ASC
        `,
        values
      );

    return rows.map(
      (row) => ({
        booking_month:
          row.booking_month,

        total_bookings:
          Number(
            row.total_bookings || 0
          ),

        completed_bookings:
          Number(
            row.completed_bookings || 0
          ),

        cancelled_bookings:
          Number(
            row.cancelled_bookings || 0
          ),

        completed_fare_value:
          Number(
            row.completed_fare_value ||
            0
          ),

        completed_commission_value:
          Number(
            row
              .completed_commission_value ||
            0
          )
      })
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Financial Summary
  |--------------------------------------------------------------------------
  */

  async getFinancialSummary(
    filters = {}
  ) {
    const conditions = [
      "b.deleted_at IS NULL"
    ];

    const values = [];

    if (filters.date_from) {
      conditions.push(
        "DATE(b.created_at) >= ?"
      );

      values.push(
        filters.date_from
      );
    }

    if (filters.date_to) {
      conditions.push(
        "DATE(b.created_at) <= ?"
      );

      values.push(
        filters.date_to
      );
    }

    if (filters.vendor_id) {
      conditions.push(
        "b.vendor_id = ?"
      );

      values.push(
        Number(filters.vendor_id)
      );
    }

    if (filters.service_type) {
      conditions.push(
        "b.service_type = ?"
      );

      values.push(
        filters.service_type
      );
    }

    const row =
      await this.queryOne(
        `
          SELECT
            COALESCE(
              SUM(b.user_offered_fare),
              0
            ) AS total_user_offered_value,

            COALESCE(
              SUM(b.final_fare),
              0
            ) AS total_final_fare_value,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.commission_amount
                  ELSE 0
                END
              ),
              0
            ) AS earned_commission_value,

            COALESCE(
              AVG(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE NULL
                END
              ),
              0
            ) AS average_completed_fare,

            COALESCE(
              AVG(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.commission_amount
                  ELSE NULL
                END
              ),
              0
            ) AS average_commission

          FROM bookings b

          WHERE
            ${conditions.join(
              "\nAND "
            )}
        `,
        values
      );

    return {
      total_user_offered_value:
        Number(
          row
            ?.total_user_offered_value ||
          0
        ),

      total_final_fare_value:
        Number(
          row?.total_final_fare_value ||
          0
        ),

      completed_fare_value:
        Number(
          row?.completed_fare_value ||
          0
        ),

      earned_commission_value:
        Number(
          row
            ?.earned_commission_value ||
          0
        ),

      average_completed_fare:
        Number(
          row?.average_completed_fare ||
          0
        ),

      average_commission:
        Number(
          row?.average_commission ||
          0
        )
    };
  }

    /*
  |--------------------------------------------------------------------------
  | Get Recent Bookings
  |--------------------------------------------------------------------------
  */

  async getRecentBookings(
    {
      limit = 10,
      serviceType = null,
      vendorId = null,
      status = null
    } = {}
  ) {
    const normalizedLimit =
      Math.min(
        Math.max(
          Number(limit) || 10,
          1
        ),
        100
      );

    const conditions = [
      "b.deleted_at IS NULL"
    ];

    const values = [];

    if (serviceType) {
      conditions.push(
        "b.service_type = ?"
      );

      values.push(
        serviceType
      );
    }

    if (vendorId) {
      conditions.push(
        "b.vendor_id = ?"
      );

      values.push(
        Number(vendorId)
      );
    }

    if (status) {
      conditions.push(
        "b.status = ?"
      );

      values.push(status);
    }

    values.push(
      normalizedLimit
    );

    return this.queryMany(
      `
        ${this.getBaseSelect()}

        WHERE
          ${conditions.join(
            "\nAND "
          )}

        ORDER BY
          b.created_at DESC,
          b.id DESC

        LIMIT ?
      `,
      values
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Searching Bookings
  |--------------------------------------------------------------------------
  */

  async getSearchingBookings(
    filters = {}
  ) {
    return this.getAdminBookings({
      ...filters,

      statuses: [
        "searching_vendor",
        "counter_offer_pending"
      ],

      has_vendor: false
    });
  }

  /*
  |--------------------------------------------------------------------------
  | Get Unassigned Vendor Bookings
  |--------------------------------------------------------------------------
  | Vendor accept kar chuka hai, lekin driver aur vehicle assign nahi hue.
  |--------------------------------------------------------------------------
  */

  async getUnassignedBookings(
    filters = {}
  ) {
    return this.getAdminBookings({
      ...filters,

      statuses: [
        "vendor_accepted",
        "waiting_for_driver"
      ],

      has_vendor: true,
      has_driver: false,
      has_vehicle: false
    });
  }

  /*
  |--------------------------------------------------------------------------
  | Get Active Ride Bookings
  |--------------------------------------------------------------------------
  */

  async getActiveRideBookings(
    filters = {}
  ) {
    return this.getAdminBookings({
      ...filters,

      statuses: [
        "confirmed",
        "driver_on_the_way",
        "driver_arrived",
        "ride_started"
      ]
    });
  }

  /*
  |--------------------------------------------------------------------------
  | Get Completed Bookings
  |--------------------------------------------------------------------------
  */

  async getCompletedBookings(
    filters = {}
  ) {
    return this.getAdminBookings({
      ...filters,
      status: "ride_completed"
    });
  }

  /*
  |--------------------------------------------------------------------------
  | Get Cancelled Bookings
  |--------------------------------------------------------------------------
  */

  async getCancelledBookings(
    filters = {}
  ) {
    return this.getAdminBookings({
      ...filters,

      statuses: [
        "cancelled_by_user",
        "cancelled_by_vendor",
        "cancelled_by_admin"
      ]
    });
  }

  /*
  |--------------------------------------------------------------------------
  | Get Expired Bookings
  |--------------------------------------------------------------------------
  */

  async getExpiredBookings(
    filters = {}
  ) {
    return this.getAdminBookings({
      ...filters,
      status: "expired"
    });
  }

  /*
  |--------------------------------------------------------------------------
  | Get Booking Expiry Candidates
  |--------------------------------------------------------------------------
  | Worker expired booking records identify karne ke liye use karega.
  |--------------------------------------------------------------------------
  */

  async getExpiryCandidates(
    {
      limit = 100
    } = {}
  ) {
    const normalizedLimit =
      Math.min(
        Math.max(
          Number(limit) || 100,
          1
        ),
        1000
      );

    return this.queryMany(
      `
        SELECT
          b.id,
          b.booking_number,
          b.user_id,
          b.service_id,
          b.service_type,
          b.vehicle_type_id,
          b.vendor_id,
          b.status,
          b.expires_at,
          b.created_at

        FROM bookings b

        WHERE b.vendor_id IS NULL

          AND b.status IN (
            'searching_vendor',
            'counter_offer_pending'
          )

          AND b.expires_at IS NOT NULL

          AND b.expires_at <= NOW()

          AND b.deleted_at IS NULL

        ORDER BY
          b.expires_at ASC,
          b.id ASC

        LIMIT ?
      `,
      [
        normalizedLimit
      ]
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Urgent Waiting-for-Driver Bookings
  |--------------------------------------------------------------------------
  | Vendor acceptance ke baad configurable minutes se driver assign na hua ho.
  |--------------------------------------------------------------------------
  */

  async getUrgentWaitingForDriverBookings(
    {
      waitingMinutes = 5,
      limit = 100
    } = {}
  ) {
    const normalizedWaitingMinutes =
      Math.max(
        Number(waitingMinutes) || 5,
        1
      );

    const normalizedLimit =
      Math.min(
        Math.max(
          Number(limit) || 100,
          1
        ),
        1000
      );

    return this.queryMany(
      `
        ${this.getBaseSelect()}

        WHERE b.status IN (
          'vendor_accepted',
          'waiting_for_driver'
        )

          AND b.vendor_id IS NOT NULL

          AND b.driver_id IS NULL

          AND b.vehicle_id IS NULL

          AND b.accepted_at IS NOT NULL

          AND b.accepted_at <=
            DATE_SUB(
              NOW(),
              INTERVAL ? MINUTE
            )

          AND b.deleted_at IS NULL

        ORDER BY
          b.accepted_at ASC,
          b.id ASC

        LIMIT ?
      `,
      [
        normalizedWaitingMinutes,
        normalizedLimit
      ]
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Stale Active Bookings
  |--------------------------------------------------------------------------
  | Status update der se aane wali active rides ko monitoring ke liye return
  | karega.
  |--------------------------------------------------------------------------
  */

  async getStaleActiveBookings(
    {
      staleMinutes = 30,
      limit = 100
    } = {}
  ) {
    const normalizedStaleMinutes =
      Math.max(
        Number(staleMinutes) || 30,
        1
      );

    const normalizedLimit =
      Math.min(
        Math.max(
          Number(limit) || 100,
          1
        ),
        1000
      );

    return this.queryMany(
      `
        ${this.getBaseSelect()}

        WHERE b.status IN (
          'confirmed',
          'driver_on_the_way',
          'driver_arrived',
          'ride_started'
        )

          AND b.updated_at <=
            DATE_SUB(
              NOW(),
              INTERVAL ? MINUTE
            )

          AND b.deleted_at IS NULL

        ORDER BY
          b.updated_at ASC,
          b.id ASC

        LIMIT ?
      `,
      [
        normalizedStaleMinutes,
        normalizedLimit
      ]
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Booking Export Rows
  |--------------------------------------------------------------------------
  | PDF/Excel/CSV report worker is method ko use karega.
  | Pagination intentionally nahi hai.
  |--------------------------------------------------------------------------
  */

  async getBookingExportRows(
    filters = {}
  ) {
    const builder =
      this.buildCommonFilters(
        filters,
        {
          includeDeleted:
            filters.include_deleted ===
              true ||
            filters.include_deleted ===
              "true",

          includePagination: false,
          includeOrderBy: true
        }
      );

    const query =
      builder.build();

    return this.queryMany(
      `
        ${this.getBaseSelect()}

        ${query.sql}
      `,
      query.values
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Compact Booking Export Rows
  |--------------------------------------------------------------------------
  | Large report ke liye lightweight result.
  |--------------------------------------------------------------------------
  */

  async getCompactBookingExportRows(
    filters = {}
  ) {
    const builder =
      this.buildCommonFilters(
        filters,
        {
          includeDeleted:
            filters.include_deleted ===
              true ||
            filters.include_deleted ===
              "true",

          includePagination: false,
          includeOrderBy: true
        }
      );

    const query =
      builder.build();

    return this.queryMany(
      `
        SELECT
          b.id,
          b.booking_number,
          b.service_type,

          s.service_name,

          u.full_name
            AS user_name,

          u.mobile
            AS user_mobile,

          fc.city_name
            AS from_city_name,

          tc.city_name
            AS to_city_name,

          b.pickup_address,
          b.drop_address,

          vt.vehicle_name
            AS vehicle_type_name,

          v.vendor_name,

          d.full_name
            AS driver_name,

          vh.registration_number,

          b.user_offered_fare,
          b.final_fare,

          b.commission_type,
          b.commission_percentage,
          b.commission_amount,

          b.status,

          b.created_at,
          b.accepted_at,
          b.confirmed_at,
          b.completed_at,
          b.cancelled_at,
          b.cancellation_reason

        FROM bookings b

        INNER JOIN users u
          ON u.id = b.user_id

        INNER JOIN services s
          ON s.id = b.service_id

        INNER JOIN vehicle_types vt
          ON vt.id = b.vehicle_type_id

        LEFT JOIN cities fc
          ON fc.id = b.from_city_id

        LEFT JOIN cities tc
          ON tc.id = b.to_city_id

        LEFT JOIN airports ap
          ON ap.id = b.airport_id

        LEFT JOIN vendors v
          ON v.id = b.vendor_id

        LEFT JOIN drivers d
          ON d.id = b.driver_id

        LEFT JOIN vehicles vh
          ON vh.id = b.vehicle_id

        ${query.sql}
      `,
      query.values
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Booking Numbers for Export
  |--------------------------------------------------------------------------
  */

  async getBookingIdsForReport(
    filters = {}
  ) {
    const builder =
      this.buildCommonFilters(
        filters,
        {
          includeDeleted: false,
          includePagination: false,
          includeOrderBy: true
        }
      );

    const query =
      builder.build();

    const rows =
      await this.queryMany(
        `
          SELECT
            b.id,
            b.booking_number

          FROM bookings b

          INNER JOIN users u
            ON u.id = b.user_id

          INNER JOIN services s
            ON s.id = b.service_id

          INNER JOIN vehicle_types vt
            ON vt.id = b.vehicle_type_id

          LEFT JOIN cities fc
            ON fc.id = b.from_city_id

          LEFT JOIN cities tc
            ON tc.id = b.to_city_id

          LEFT JOIN airports ap
            ON ap.id = b.airport_id

          LEFT JOIN vendors v
            ON v.id = b.vendor_id

          LEFT JOIN drivers d
            ON d.id = b.driver_id

          LEFT JOIN vehicles vh
            ON vh.id = b.vehicle_id

          ${query.sql}
        `,
        query.values
      );

    return rows.map(
      (row) => ({
        id: Number(row.id),
        booking_number:
          row.booking_number
      })
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Booking Status Timeline
  |--------------------------------------------------------------------------
  */

  async getBookingTimeline(
    bookingId
  ) {
    const normalizedBookingId =
      this.normalizePositiveInteger(
        bookingId
      );

    if (!normalizedBookingId) {
      throw new Error(
        "Valid booking ID is required"
      );
    }

    return this.queryMany(
      `
        SELECT
          bsh.id,
          bsh.booking_id,
          bsh.old_status,
          bsh.new_status,
          bsh.changed_by_type,
          bsh.changed_by_id,
          bsh.remarks,
          bsh.created_at

        FROM booking_status_history bsh

        WHERE bsh.booking_id = ?

        ORDER BY
          bsh.created_at ASC,
          bsh.id ASC
      `,
      [
        normalizedBookingId
      ]
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Booking Vendor Responses
  |--------------------------------------------------------------------------
  */

  async getBookingVendorResponses(
    bookingId
  ) {
    const normalizedBookingId =
      this.normalizePositiveInteger(
        bookingId
      );

    if (!normalizedBookingId) {
      throw new Error(
        "Valid booking ID is required"
      );
    }

    return this.queryMany(
      `
        SELECT
          bvr.id,
          bvr.booking_id,
          bvr.vendor_id,

          v.vendor_name,
          v.owner_name,
          v.mobile
            AS vendor_mobile,

          bvr.user_offered_fare,
          bvr.vendor_counter_fare,
          bvr.response_status,
          bvr.temporary_reserved_until,
          bvr.notified_at,
          bvr.responded_at,
          bvr.created_at,
          bvr.updated_at

        FROM booking_vendor_requests bvr

        INNER JOIN vendors v
          ON v.id = bvr.vendor_id

        WHERE bvr.booking_id = ?

        ORDER BY
          bvr.created_at ASC,
          bvr.id ASC
      `,
      [
        normalizedBookingId
      ]
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Booking Assignment History
  |--------------------------------------------------------------------------
  */

  async getBookingAssignmentHistory(
    bookingId
  ) {
    const normalizedBookingId =
      this.normalizePositiveInteger(
        bookingId
      );

    if (!normalizedBookingId) {
      throw new Error(
        "Valid booking ID is required"
      );
    }

    return this.queryMany(
      `
        SELECT
          ba.id,
          ba.booking_id,
          ba.vendor_id,
          ba.driver_id,
          ba.vehicle_id,
          ba.commission_amount,
          ba.wallet_transaction_id,
          ba.assigned_by_type,
          ba.assigned_by_id,
          ba.assigned_at,
          ba.status,
          ba.created_at,
          ba.updated_at,

          v.vendor_name,

          d.full_name
            AS driver_name,

          d.mobile
            AS driver_mobile,

          vh.registration_number,
          vh.make,
          vh.model,
          vh.color

        FROM booking_assignments ba

        INNER JOIN vendors v
          ON v.id = ba.vendor_id

        INNER JOIN drivers d
          ON d.id = ba.driver_id

        INNER JOIN vehicles vh
          ON vh.id = ba.vehicle_id

        WHERE ba.booking_id = ?

        ORDER BY
          ba.assigned_at DESC,
          ba.id DESC
      `,
      [
        normalizedBookingId
      ]
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Full Booking Audit View
  |--------------------------------------------------------------------------
  */

  async getFullBookingAudit(
    bookingId
  ) {
    const booking =
      await this.getAdminBookingById(
        bookingId
      );

    if (!booking) {
      return null;
    }

    const [
      timeline,
      vendorResponses,
      assignmentHistory
    ] = await Promise.all([
      this.getBookingTimeline(
        bookingId
      ),

      this.getBookingVendorResponses(
        bookingId
      ),

      this.getBookingAssignmentHistory(
        bookingId
      )
    ]);

    return {
      booking,
      timeline,
      vendor_responses:
        vendorResponses,
      assignment_history:
        assignmentHistory
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Get Booking Count by Date
  |--------------------------------------------------------------------------
  */

  async getBookingCountByDate(
    date
  ) {
    const normalizedDate =
      this.normalizeString(date);

    if (!normalizedDate) {
      throw new Error(
        "Valid date is required"
      );
    }

    const row =
      await this.queryOne(
        `
          SELECT
            COUNT(*) AS total
          FROM bookings b
          WHERE DATE(b.created_at) = ?
            AND b.deleted_at IS NULL
        `,
        [
          normalizedDate
        ]
      );

    return Number(
      row?.total || 0
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Get Today's Booking Summary
  |--------------------------------------------------------------------------
  */

  async getTodaySummary() {
    const row =
      await this.queryOne(
        `
          SELECT
            COUNT(*) AS total_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'searching_vendor',
                  'counter_offer_pending'
                )
                THEN 1
                ELSE 0
              END
            ) AS searching_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'confirmed',
                  'driver_on_the_way',
                  'driver_arrived',
                  'ride_started'
                )
                THEN 1
                ELSE 0
              END
            ) AS active_bookings,

            SUM(
              CASE
                WHEN b.status =
                  'ride_completed'
                THEN 1
                ELSE 0
              END
            ) AS completed_bookings,

            SUM(
              CASE
                WHEN b.status IN (
                  'cancelled_by_user',
                  'cancelled_by_vendor',
                  'cancelled_by_admin'
                )
                THEN 1
                ELSE 0
              END
            ) AS cancelled_bookings,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.final_fare
                  ELSE 0
                END
              ),
              0
            ) AS completed_fare_value,

            COALESCE(
              SUM(
                CASE
                  WHEN b.status =
                    'ride_completed'
                  THEN b.commission_amount
                  ELSE 0
                END
              ),
              0
            ) AS commission_value

          FROM bookings b

          WHERE DATE(b.created_at) =
            CURRENT_DATE()

            AND b.deleted_at IS NULL
        `
      );

    return {
      total_bookings:
        Number(
          row?.total_bookings || 0
        ),

      searching_bookings:
        Number(
          row?.searching_bookings || 0
        ),

      active_bookings:
        Number(
          row?.active_bookings || 0
        ),

      completed_bookings:
        Number(
          row?.completed_bookings || 0
        ),

      cancelled_bookings:
        Number(
          row?.cancelled_bookings || 0
        ),

      completed_fare_value:
        Number(
          row?.completed_fare_value || 0
        ),

      commission_value:
        Number(
          row?.commission_value || 0
        )
    };
  }
}

/*
|--------------------------------------------------------------------------
| Default Repository Instance
|--------------------------------------------------------------------------
*/

const bookingQueryRepository =
  new BookingQueryRepository();

/*
|--------------------------------------------------------------------------
| Exports
|--------------------------------------------------------------------------
| Part 2, Part 3 aur Part 4 ke methods isi class mein exports se pehle add honge.
|--------------------------------------------------------------------------
*/

module.exports =
  bookingQueryRepository;

module.exports.BookingQueryRepository =
  BookingQueryRepository;