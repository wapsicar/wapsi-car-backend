const crypto = require("crypto");

const database = require(
  "../../../config/database"
);

const bookingRepository = require(
  "../repositories/booking.repository"
);

const bookingVendorRequestRepository = require(
  "../repositories/bookingVendorRequest.repository"
);

const bookingStatusHistoryRepository = require(
  "../repositories/bookingStatusHistory.repository"
);

const vendorMatchingService = require(
  "./vendorMatching.service"
);

const AppError = require(
  "../../../utils/AppError"
);

const logger = require(
  "../../../config/logger"
);

const {
  scheduleBookingExpiry
} = require(
  "../../../queues/bookingExpiry.queue"
);

const {
  queueNewBookingBroadcast
} = require(
  "../../../queues/bookingNotification.queue"
);

const {
  getIO,
  isSocketInitialized
} = require(
  "../../../sockets"
);

const {
  emitNewBookingToVendors,
  emitBookingEventToUser,
  emitBookingEventToAdmins,
  BOOKING_SOCKET_EVENTS
} = require(
  "../../../sockets/booking.socket"
);

const {
  SERVICE_TYPES,
  SERVICE_TYPE_VALUES,
  AIRPORT_TRIP_TYPE_VALUES,
  PACKAGE_TYPE_VALUES,
  BOOKING_NUMBER_PREFIXES
} = require(
  "../../../constants/serviceType.constants"
);

/*
|--------------------------------------------------------------------------
| Constants
|--------------------------------------------------------------------------
*/

const SUPPORTED_SERVICE_TYPES =
  SERVICE_TYPE_VALUES;

const AIRPORT_TRIP_TYPES =
  AIRPORT_TRIP_TYPE_VALUES;

const PACKAGE_TYPES =
  PACKAGE_TYPE_VALUES;

const DEFAULT_BOOKING_EXPIRY_SECONDS =
  Number(
    process.env
      .BOOKING_EXPIRY_SECONDS ||
      120
  );

const MINIMUM_BOOKING_EXPIRY_SECONDS =
  30;

const MAXIMUM_BOOKING_EXPIRY_SECONDS =
  900;

/*
|--------------------------------------------------------------------------
| Normalize Positive Integer
|--------------------------------------------------------------------------
*/

const normalizePositiveInteger = (
  value,
  fieldName,
  {
    required = true
  } = {}
) => {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    if (!required) {
      return null;
    }

    throw new AppError(
      `${fieldName} is required`,
      422,
      "VALIDATION_ERROR",
      {
        field: fieldName
      }
    );
  }

  const normalizedValue =
    Number(value);

  if (
    !Number.isInteger(
      normalizedValue
    ) ||
    normalizedValue <= 0
  ) {
    throw new AppError(
      `${fieldName} must be a valid positive integer`,
      422,
      "VALIDATION_ERROR",
      {
        field: fieldName,
        value
      }
    );
  }

  return normalizedValue;
};

/*
|--------------------------------------------------------------------------
| Normalize Optional String
|--------------------------------------------------------------------------
*/

const normalizeOptionalString = (
  value,
  maxLength = null
) => {
  if (
    value === undefined ||
    value === null
  ) {
    return null;
  }

  const normalizedValue =
    String(value).trim();

  if (!normalizedValue) {
    return null;
  }

  if (
    maxLength &&
    normalizedValue.length >
      maxLength
  ) {
    throw new AppError(
      `Value cannot exceed ${maxLength} characters`,
      422,
      "VALIDATION_ERROR"
    );
  }

  return normalizedValue;
};

/*
|--------------------------------------------------------------------------
| Normalize Required String
|--------------------------------------------------------------------------
*/

const normalizeRequiredString = (
  value,
  fieldName,
  maxLength = null
) => {
  const normalizedValue =
    normalizeOptionalString(
      value,
      maxLength
    );

  if (!normalizedValue) {
    throw new AppError(
      `${fieldName} is required`,
      422,
      "VALIDATION_ERROR",
      {
        field: fieldName
      }
    );
  }

  return normalizedValue;
};

/*
|--------------------------------------------------------------------------
| Normalize Decimal
|--------------------------------------------------------------------------
*/

const normalizeDecimal = (
  value,
  fieldName,
  {
    required = true,
    minimum = null,
    maximum = null,
    decimalPlaces = 2
  } = {}
) => {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    if (!required) {
      return null;
    }

    throw new AppError(
      `${fieldName} is required`,
      422,
      "VALIDATION_ERROR",
      {
        field: fieldName
      }
    );
  }

  const normalizedValue =
    Number(value);

  if (
    !Number.isFinite(
      normalizedValue
    )
  ) {
    throw new AppError(
      `${fieldName} must be a valid number`,
      422,
      "VALIDATION_ERROR",
      {
        field: fieldName,
        value
      }
    );
  }

  if (
    minimum !== null &&
    normalizedValue < minimum
  ) {
    throw new AppError(
      `${fieldName} must be at least ${minimum}`,
      422,
      "VALIDATION_ERROR",
      {
        field: fieldName,
        minimum
      }
    );
  }

  if (
    maximum !== null &&
    normalizedValue > maximum
  ) {
    throw new AppError(
      `${fieldName} cannot exceed ${maximum}`,
      422,
      "VALIDATION_ERROR",
      {
        field: fieldName,
        maximum
      }
    );
  }

  return Number(
    normalizedValue.toFixed(
      decimalPlaces
    )
  );
};

/*
|--------------------------------------------------------------------------
| Normalize Latitude
|--------------------------------------------------------------------------
*/

const normalizeLatitude = (
  value,
  fieldName,
  {
    required = true
  } = {}
) => {
  return normalizeDecimal(
    value,
    fieldName,
    {
      required,
      minimum: -90,
      maximum: 90,
      decimalPlaces: 7
    }
  );
};

/*
|--------------------------------------------------------------------------
| Normalize Longitude
|--------------------------------------------------------------------------
*/

const normalizeLongitude = (
  value,
  fieldName,
  {
    required = true
  } = {}
) => {
  return normalizeDecimal(
    value,
    fieldName,
    {
      required,
      minimum: -180,
      maximum: 180,
      decimalPlaces: 7
    }
  );
};

/*
|--------------------------------------------------------------------------
| Validate Service Type
|--------------------------------------------------------------------------
*/

const normalizeServiceType = (
  serviceType
) => {
  const normalizedValue =
    normalizeRequiredString(
      serviceType,
      "Service type",
      50
    )
      .toLowerCase();

  if (
    !SUPPORTED_SERVICE_TYPES.includes(
      normalizedValue
    )
  ) {
    throw new AppError(
      "Unsupported booking service type",
      422,
      "INVALID_SERVICE_TYPE",
      {
        service_type:
          normalizedValue,
        supported_service_types:
          SUPPORTED_SERVICE_TYPES
      }
    );
  }

  return normalizedValue;
};

/*
|--------------------------------------------------------------------------
| Booking Expiry
|--------------------------------------------------------------------------
*/

const getBookingExpirySeconds =
  () => {
    return Math.min(
      Math.max(
        DEFAULT_BOOKING_EXPIRY_SECONDS,
        MINIMUM_BOOKING_EXPIRY_SECONDS
      ),
      MAXIMUM_BOOKING_EXPIRY_SECONDS
    );
  };

const calculateBookingExpiry =
  () => {
    const expiryDate =
      new Date();

    expiryDate.setSeconds(
      expiryDate.getSeconds() +
        getBookingExpirySeconds()
    );

    return expiryDate;
  };

/*
|--------------------------------------------------------------------------
| Booking Number
|--------------------------------------------------------------------------
*/

const getServicePrefix = (
  serviceType
) => {
  return (
    BOOKING_NUMBER_PREFIXES[serviceType] ||
    "BK"
  );
};

const getBookingDatePart = () => {
  const now = new Date();

  const year = String(
    now.getUTCFullYear()
  ).slice(-2);

  const month = String(
    now.getUTCMonth() + 1
  ).padStart(2, "0");

  const day = String(
    now.getUTCDate()
  ).padStart(2, "0");

  return `${year}${month}${day}`;
};

const generateRandomBookingPart =
  () => {
    return crypto
      .randomInt(
        100000,
        999999
      )
      .toString();
  };

const generateUniqueBookingNumber =
  async (
    serviceType,
    connection
  ) => {
    const prefix =
      getServicePrefix(
        serviceType
      );

    const datePart =
      getBookingDatePart();

    const maximumAttempts = 10;

    for (
      let attempt = 1;
      attempt <= maximumAttempts;
      attempt += 1
    ) {
      const bookingNumber =
        `${prefix}-${datePart}-${generateRandomBookingPart()}`;

      const exists =
        await bookingRepository
          .bookingNumberExists(
            bookingNumber,
            connection
          );

      if (!exists) {
        return bookingNumber;
      }
    }

    throw new AppError(
      "Unable to generate a unique booking number",
      500,
      "BOOKING_NUMBER_GENERATION_FAILED"
    );
  };

/*
|--------------------------------------------------------------------------
| Normalize Common Booking Data
|--------------------------------------------------------------------------
*/

const normalizeCommonData = ({
  userId,
  serviceId,
  serviceType,
  vehicleTypeId,

  pickupAddress,
  pickupLatitude,
  pickupLongitude,

  dropAddress = null,
  dropLatitude = null,
  dropLongitude = null,

  passengers = 1,
  luggage = 0,

  userOfferedFare,
  notes = null
}) => {
  const normalizedServiceType =
    normalizeServiceType(
      serviceType
    );

  return {
    userId:
      normalizePositiveInteger(
        userId,
        "User ID"
      ),

    serviceId:
      normalizePositiveInteger(
        serviceId,
        "Service ID"
      ),

    serviceType:
      normalizedServiceType,

    vehicleTypeId:
      normalizePositiveInteger(
        vehicleTypeId,
        "Vehicle type ID"
      ),

    pickupAddress:
      normalizeRequiredString(
        pickupAddress,
        "Pickup address",
        500
      ),

    pickupLatitude:
      normalizeLatitude(
        pickupLatitude,
        "Pickup latitude"
      ),

    pickupLongitude:
      normalizeLongitude(
        pickupLongitude,
        "Pickup longitude"
      ),

    dropAddress:
      normalizeOptionalString(
        dropAddress,
        500
      ),

    dropLatitude:
      normalizeLatitude(
        dropLatitude,
        "Drop latitude",
        {
          required: false
        }
      ),

    dropLongitude:
      normalizeLongitude(
        dropLongitude,
        "Drop longitude",
        {
          required: false
        }
      ),

    passengers:
      normalizePositiveInteger(
        passengers,
        "Passengers"
      ),

    luggage:
      luggage === undefined ||
      luggage === null ||
      luggage === ""
        ? 0
        : Math.max(
            Number(luggage) || 0,
            0
          ),

    userOfferedFare:
      normalizeDecimal(
        userOfferedFare,
        "User offered fare",
        {
          minimum: 1,
          maximum: 999999999.99
        }
      ),

    notes:
      normalizeOptionalString(
        notes,
        1000
      )
  };
};

/*
|--------------------------------------------------------------------------
| Normalize Hourly Rental
|--------------------------------------------------------------------------
*/

const normalizeHourlyRentalData =
  (input) => {
    const common =
      normalizeCommonData(
        input
      );

    const rentalHours =
      normalizePositiveInteger(
        input.rentalHours,
        "Rental hours"
      );

    if (
      rentalHours < 5 ||
      rentalHours > 10
    ) {
      throw new AppError(
        "Rental hours must be between 5 and 10",
        422,
        "INVALID_RENTAL_HOURS",
        {
          minimum_hours: 5,
          maximum_hours: 10
        }
      );
    }

    const packageType =
      normalizeRequiredString(
        input.packageType,
        "Package type",
        30
      )
        .toLowerCase();

    if (
      !PACKAGE_TYPES.includes(
        packageType
      )
    ) {
      throw new AppError(
        "Invalid rental package type",
        422,
        "INVALID_PACKAGE_TYPE",
        {
          package_type:
            packageType,
          supported_package_types:
            PACKAGE_TYPES
        }
      );
    }

    const fromCityId =
      normalizePositiveInteger(
        input.fromCityId,
        "Pickup city ID"
      );

    return {
      ...common,

      fromCityId,
      toCityId: null,

      airportId: null,
      airportTripType: null,

      rentalHours,
      packageType,

      flightNumber: null,

      matchingCityId:
        fromCityId
    };
  };

/*
|--------------------------------------------------------------------------
| Normalize Airport Booking
|--------------------------------------------------------------------------
*/

const normalizeAirportData = (
  input
) => {
  const common =
    normalizeCommonData(
      input
    );

  const airportId =
    normalizePositiveInteger(
      input.airportId,
      "Airport ID"
    );

  const airportTripType =
    normalizeRequiredString(
      input.airportTripType,
      "Airport trip type",
      30
    )
      .toLowerCase();

  if (
    !AIRPORT_TRIP_TYPES.includes(
      airportTripType
    )
  ) {
    throw new AppError(
      "Invalid airport trip type",
      422,
      "INVALID_AIRPORT_TRIP_TYPE",
      {
        airport_trip_type:
          airportTripType,
        supported_trip_types:
          AIRPORT_TRIP_TYPES
      }
    );
  }

  const fromCityId =
    normalizePositiveInteger(
      input.fromCityId,
      "Pickup city ID"
    );

  if (!common.dropAddress) {
    throw new AppError(
      "Drop address is required for airport booking",
      422,
      "DROP_ADDRESS_REQUIRED"
    );
  }

  if (
    common.dropLatitude === null ||
    common.dropLongitude === null
  ) {
    throw new AppError(
      "Drop latitude and longitude are required for airport booking",
      422,
      "DROP_LOCATION_REQUIRED"
    );
  }

  return {
    ...common,

    fromCityId,
    toCityId: null,

    airportId,
    airportTripType,

    rentalHours: null,
    packageType: null,

    flightNumber:
      normalizeOptionalString(
        input.flightNumber,
        100
      ),

    matchingCityId:
      fromCityId
  };
};

/*
|--------------------------------------------------------------------------
| Normalize City-to-City Booking
|--------------------------------------------------------------------------
*/

const normalizeCityToCityData =
  (input) => {
    const common =
      normalizeCommonData(
        input
      );

    const fromCityId =
      normalizePositiveInteger(
        input.fromCityId,
        "From city ID"
      );

    const toCityId =
      normalizePositiveInteger(
        input.toCityId,
        "To city ID"
      );

    if (
      fromCityId === toCityId
    ) {
      throw new AppError(
        "From city and to city must be different",
        422,
        "SAME_ORIGIN_AND_DESTINATION"
      );
    }

    if (!common.dropAddress) {
      throw new AppError(
        "Drop address is required for city-to-city booking",
        422,
        "DROP_ADDRESS_REQUIRED"
      );
    }

    if (
      common.dropLatitude === null ||
      common.dropLongitude === null
    ) {
      throw new AppError(
        "Drop latitude and longitude are required for city-to-city booking",
        422,
        "DROP_LOCATION_REQUIRED"
      );
    }

    return {
      ...common,

      fromCityId,
      toCityId,

      airportId: null,
      airportTripType: null,

      rentalHours: null,
      packageType: null,

      flightNumber: null,

      matchingCityId:
        fromCityId
    };
  };

/*
|--------------------------------------------------------------------------
| Normalize Booking by Service
|--------------------------------------------------------------------------
*/

const normalizeBookingData = (
  input
) => {
  const serviceType =
    normalizeServiceType(
      input.serviceType
    );

  const normalizedInput = {
    ...input,
    serviceType
  };

  switch (serviceType) {
    case SERVICE_TYPES.HOURLY_RENTAL:
      return normalizeHourlyRentalData(
        normalizedInput
      );

    case SERVICE_TYPES.AIRPORT_PICK_DROP:
      return normalizeAirportData(
        normalizedInput
      );

    case SERVICE_TYPES.CITY_TO_CITY:
      return normalizeCityToCityData(
        normalizedInput
      );

    default:
      throw new AppError(
        "Unsupported booking service type",
        422,
        "INVALID_SERVICE_TYPE"
      );
  }
};

/*
|--------------------------------------------------------------------------
| Build Booking Response
|--------------------------------------------------------------------------
*/

const buildBookingResponse = ({
  booking,
  vendorMatching
}) => {
  return {
    booking: {
      id:
        Number(booking.id),

      booking_number:
        booking.booking_number,

      user_id:
        Number(booking.user_id),

      service_id:
        Number(booking.service_id),

      service_type:
        booking.service_type,

      vehicle_type_id:
        Number(
          booking.vehicle_type_id
        ),

      from_city_id:
        booking.from_city_id
          ? Number(
              booking.from_city_id
            )
          : null,

      to_city_id:
        booking.to_city_id
          ? Number(
              booking.to_city_id
            )
          : null,

      airport_id:
        booking.airport_id
          ? Number(
              booking.airport_id
            )
          : null,

      airport_trip_type:
        booking.airport_trip_type,

      pickup_address:
        booking.pickup_address,

      drop_address:
        booking.drop_address,

      rental_hours:
        booking.rental_hours
          ? Number(
              booking.rental_hours
            )
          : null,

      package_type:
        booking.package_type,

      passengers:
        Number(
          booking.passengers
        ),

      luggage:
        Number(
          booking.luggage || 0
        ),

      flight_number:
        booking.flight_number,

      user_offered_fare:
        Number(
          booking.user_offered_fare
        ),

      final_fare:
        booking.final_fare ===
          null
          ? null
          : Number(
              booking.final_fare
            ),

      status:
        booking.status,

      expires_at:
        booking.expires_at,

      notes:
        booking.notes,

      created_at:
        booking.created_at
    },

    vendor_matching: {
      total_eligible_vendors:
        vendorMatching
          .total_eligible_vendors,

      searching:
        vendorMatching
          .total_eligible_vendors >
        0
    }
  };
};

/*
|--------------------------------------------------------------------------
| Safe Post-Commit Task
|--------------------------------------------------------------------------
*/

const runPostCommitTask = async (
  taskName,
  callback,
  context = {}
) => {
  try {
    return await callback();
  } catch (error) {
    logger.error(
      {
        task: taskName,
        ...context,
        error: error.message,
        stack: error.stack
      },
      "Booking post-commit task failed"
    );

    return null;
  }
};

/*
|--------------------------------------------------------------------------
| Create Booking
|--------------------------------------------------------------------------
*/

const createBooking = async (
  input
) => {
  const normalizedData =
    normalizeBookingData(
      input
    );

  const transactionResult =
    await database.transaction(
      async (connection) => {
        /*
        |--------------------------------------------------------------------------
        | Active Booking Limit
        |--------------------------------------------------------------------------
        */

        const activeBookingCount =
          await bookingRepository
            .countUserActiveBookings(
              normalizedData.userId,
              connection
            );

        const maximumActiveBookings =
          Number(
            process.env
              .MAX_ACTIVE_BOOKINGS_PER_USER ||
              1
          );

        if (
          activeBookingCount >=
          maximumActiveBookings
        ) {
          throw new AppError(
            "You already have an active booking",
            409,
            "ACTIVE_BOOKING_ALREADY_EXISTS",
            {
              active_booking_count:
                activeBookingCount,
              maximum_active_bookings:
                maximumActiveBookings
            }
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Eligible Vendor Matching
        |--------------------------------------------------------------------------
        */

        const vendorMatching =
          await vendorMatchingService
            .requireEligibleVendors(
              {
                serviceId:
                  normalizedData
                    .serviceId,

                cityId:
                  normalizedData
                    .matchingCityId,

                vehicleTypeId:
                  normalizedData
                    .vehicleTypeId,

                requireAvailableDriver:
                  true,

                requireAvailableVehicle:
                  true,

                requireMinimumWalletBalance:
                  true
              },
              connection
            );

        /*
        |--------------------------------------------------------------------------
        | Generate Booking Number
        |--------------------------------------------------------------------------
        */

        const bookingNumber =
          await generateUniqueBookingNumber(
            normalizedData.serviceType,
            connection
          );

        const expiresAt =
          calculateBookingExpiry();

        /*
        |--------------------------------------------------------------------------
        | Insert Booking
        |--------------------------------------------------------------------------
        */

        const booking =
          await bookingRepository.create(
            {
              bookingNumber,

              userId:
                normalizedData.userId,

              serviceId:
                normalizedData
                  .serviceId,

              serviceType:
                normalizedData
                  .serviceType,

              vehicleTypeId:
                normalizedData
                  .vehicleTypeId,

              fromCityId:
                normalizedData
                  .fromCityId,

              toCityId:
                normalizedData
                  .toCityId,

              airportId:
                normalizedData
                  .airportId,

              airportTripType:
                normalizedData
                  .airportTripType,

              pickupAddress:
                normalizedData
                  .pickupAddress,

              pickupLatitude:
                normalizedData
                  .pickupLatitude,

              pickupLongitude:
                normalizedData
                  .pickupLongitude,

              dropAddress:
                normalizedData
                  .dropAddress,

              dropLatitude:
                normalizedData
                  .dropLatitude,

              dropLongitude:
                normalizedData
                  .dropLongitude,

              rentalHours:
                normalizedData
                  .rentalHours,

              packageType:
                normalizedData
                  .packageType,

              passengers:
                normalizedData
                  .passengers,

              luggage:
                normalizedData
                  .luggage,

              flightNumber:
                normalizedData
                  .flightNumber,

              userOfferedFare:
                normalizedData
                  .userOfferedFare,

              expiresAt,

              notes:
                normalizedData.notes,

              status:
                "searching_vendor"
            },
            connection
          );

        if (!booking) {
          throw new AppError(
            "Booking could not be created",
            500,
            "BOOKING_CREATION_FAILED"
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Create Vendor Requests
        |--------------------------------------------------------------------------
        */

        const vendorRequestResult =
          await bookingVendorRequestRepository
            .createMany(
              {
                bookingId:
                  booking.id,

                vendorIds:
                  vendorMatching
                    .vendor_ids,

                userOfferedFare:
                  normalizedData
                    .userOfferedFare,

                responseStatus:
                  "pending",

                notifiedAt:
                  new Date()
              },
              connection
            );

        if (
          vendorRequestResult
            .insertedVendorIds
            .length === 0
        ) {
          throw new AppError(
            "Vendor booking requests could not be created",
            500,
            "VENDOR_REQUEST_CREATION_FAILED"
          );
        }

        /*
        |--------------------------------------------------------------------------
        | Initial Status History
        |--------------------------------------------------------------------------
        */

        await bookingStatusHistoryRepository
          .create(
            {
              bookingId:
                booking.id,

              oldStatus:
                null,

              newStatus:
                "searching_vendor",

              changedByType:
                "user",

              changedById:
                normalizedData
                  .userId,

              remarks:
                "Booking created and sent to eligible vendors"
            },
            connection
          );

        return {
          booking,
          vendorMatching,
          expiresAt
        };
      }
    );

  const {
    booking,
    vendorMatching,
    expiresAt
  } = transactionResult;

  /*
  |--------------------------------------------------------------------------
  | Schedule Booking Expiry
  |--------------------------------------------------------------------------
  */

  await runPostCommitTask(
    "schedule-booking-expiry",
    () =>
      scheduleBookingExpiry({
        bookingId:
          booking.id,

        bookingNumber:
          booking.booking_number,

        expiresAt
      }),
    {
      bookingId:
        booking.id
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Queue Vendor Notification
  |--------------------------------------------------------------------------
  */

  await runPostCommitTask(
    "queue-new-booking-broadcast",
    () =>
      queueNewBookingBroadcast({
        booking: {
          id:
            booking.id,

          booking_id:
            booking.id,

          booking_number:
            booking.booking_number,

          service_id:
            booking.service_id,

          service_type:
            booking.service_type,

          vehicle_type_id:
            booking.vehicle_type_id,

          from_city_id:
            booking.from_city_id,

          to_city_id:
            booking.to_city_id,

          airport_id:
            booking.airport_id,

          airport_trip_type:
            booking.airport_trip_type,

          pickup_address:
            booking.pickup_address,

          drop_address:
            booking.drop_address,

          rental_hours:
            booking.rental_hours,

          package_type:
            booking.package_type,

          passengers:
            booking.passengers,

          luggage:
            booking.luggage,

          flight_number:
            booking.flight_number,

          user_offered_fare:
            booking.user_offered_fare,

          status:
            booking.status,

          expires_at:
            booking.expires_at,

          created_at:
            booking.created_at
        },

        vendorIds:
          vendorMatching
            .vendor_ids
      }),
    {
      bookingId:
        booking.id
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Immediate Socket Broadcast
  |--------------------------------------------------------------------------
  | Queue notification ke saath immediate Socket.IO event real-time UX ke liye.
  |--------------------------------------------------------------------------
  */

  if (
    isSocketInitialized()
  ) {
    await runPostCommitTask(
      "socket-new-booking-broadcast",
      async () => {
        const io = getIO();

        const socketBooking = {
          booking_id:
            booking.id,

          booking_number:
            booking.booking_number,

          service_id:
            booking.service_id,

          service_type:
            booking.service_type,

          vehicle_type_id:
            booking.vehicle_type_id,

          from_city_id:
            booking.from_city_id,

          to_city_id:
            booking.to_city_id,

          airport_id:
            booking.airport_id,

          airport_trip_type:
            booking.airport_trip_type,

          pickup_address:
            booking.pickup_address,

          pickup_latitude:
            booking.pickup_latitude,

          pickup_longitude:
            booking.pickup_longitude,

          drop_address:
            booking.drop_address,

          drop_latitude:
            booking.drop_latitude,

          drop_longitude:
            booking.drop_longitude,

          rental_hours:
            booking.rental_hours,

          package_type:
            booking.package_type,

          passengers:
            booking.passengers,

          luggage:
            booking.luggage,

          flight_number:
            booking.flight_number,

          user_offered_fare:
            booking.user_offered_fare,

          notes:
            booking.notes,

          status:
            booking.status,

          expires_at:
            booking.expires_at,

          created_at:
            booking.created_at
        };

        emitNewBookingToVendors({
          io,

          vendorIds:
            vendorMatching
              .vendor_ids,

          booking:
            socketBooking
        });

        emitBookingEventToUser({
          io,

          userId:
            booking.user_id,

          event:
            BOOKING_SOCKET_EVENTS
              .SEARCHING,

          data:
            socketBooking
        });

        emitBookingEventToAdmins({
          io,

          event:
            BOOKING_SOCKET_EVENTS
              .NEW_BOOKING,

          data:
            socketBooking
        });

        return true;
      },
      {
        bookingId:
          booking.id
      }
    );
  }

  logger.info(
    {
      bookingId:
        booking.id,

      bookingNumber:
        booking.booking_number,

      userId:
        booking.user_id,

      serviceType:
        booking.service_type,

      eligibleVendorCount:
        vendorMatching
          .total_eligible_vendors,

      expiresAt:
        booking.expires_at
    },
    "Booking created successfully"
  );

  return buildBookingResponse({
    booking,
    vendorMatching
  });
};

/*
|--------------------------------------------------------------------------
| Create Hourly Rental Booking
|--------------------------------------------------------------------------
*/

const createHourlyRentalBooking =
  async ({
    userId,
    serviceId,
    vehicleTypeId,
    fromCityId,

    pickupAddress,
    pickupLatitude,
    pickupLongitude,

    dropAddress = null,
    dropLatitude = null,
    dropLongitude = null,

    rentalHours,
    packageType,

    passengers = 1,
    luggage = 0,

    userOfferedFare,
    notes = null
  }) => {
    return createBooking({
      userId,
      serviceId,
      serviceType:
        SERVICE_TYPES.HOURLY_RENTAL,
      vehicleTypeId,
      fromCityId,

      pickupAddress,
      pickupLatitude,
      pickupLongitude,

      dropAddress,
      dropLatitude,
      dropLongitude,

      rentalHours,
      packageType,

      passengers,
      luggage,

      userOfferedFare,
      notes
    });
  };

/*
|--------------------------------------------------------------------------
| Create Airport Booking
|--------------------------------------------------------------------------
*/

const createAirportBooking =
  async ({
    userId,
    serviceId,
    vehicleTypeId,

    fromCityId,
    airportId,
    airportTripType,

    pickupAddress,
    pickupLatitude,
    pickupLongitude,

    dropAddress,
    dropLatitude,
    dropLongitude,

    passengers = 1,
    luggage = 0,

    flightNumber = null,

    userOfferedFare,
    notes = null
  }) => {
    return createBooking({
      userId,
      serviceId,
      serviceType:
        SERVICE_TYPES.AIRPORT_PICK_DROP,
      vehicleTypeId,

      fromCityId,
      airportId,
      airportTripType,

      pickupAddress,
      pickupLatitude,
      pickupLongitude,

      dropAddress,
      dropLatitude,
      dropLongitude,

      passengers,
      luggage,
      flightNumber,

      userOfferedFare,
      notes
    });
  };

/*
|--------------------------------------------------------------------------
| Create City-to-City Booking
|--------------------------------------------------------------------------
*/

const createCityToCityBooking =
  async ({
    userId,
    serviceId,
    vehicleTypeId,

    fromCityId,
    toCityId,

    pickupAddress,
    pickupLatitude,
    pickupLongitude,

    dropAddress,
    dropLatitude,
    dropLongitude,

    passengers = 1,
    luggage = 0,

    userOfferedFare,
    notes = null
  }) => {
    return createBooking({
      userId,
      serviceId,
      serviceType:
        SERVICE_TYPES.CITY_TO_CITY,
      vehicleTypeId,

      fromCityId,
      toCityId,

      pickupAddress,
      pickupLatitude,
      pickupLongitude,

      dropAddress,
      dropLatitude,
      dropLongitude,

      passengers,
      luggage,

      userOfferedFare,
      notes
    });
  };

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  createBooking,

  createHourlyRentalBooking,
  createAirportBooking,
  createCityToCityBooking
};
