const AppError = require(
  "../../../utils/AppError"
);

/*
|--------------------------------------------------------------------------
| Supported Services
|--------------------------------------------------------------------------
*/

const SUPPORTED_SERVICES = [
  "hourly_rental",
  "airport_pickup",
  "airport_drop",
  "airport_pick_drop",
  "city_to_city"
];

/*
|--------------------------------------------------------------------------
| Validate Service Type
|--------------------------------------------------------------------------
*/

const validateServiceType = (
  serviceType
) => {
  if (
    !SUPPORTED_SERVICES.includes(
      serviceType
    )
  ) {
    throw new AppError(
      "Invalid booking service type",
      422,
      "INVALID_SERVICE_TYPE"
    );
  }

  return serviceType;
};

/*
|--------------------------------------------------------------------------
| Booking Expiry
|--------------------------------------------------------------------------
| Default booking request expiry = 2 minutes
*/

const getBookingExpiryTime = (
  minutes = 2
) => {
  const expiry = new Date();

  expiry.setMinutes(
    expiry.getMinutes() + minutes
  );

  return expiry;
};

/*
|--------------------------------------------------------------------------
| Counter Offer Expiry
|--------------------------------------------------------------------------
*/

const getCounterOfferExpiryTime = (
  minutes = 2
) => {
  const expiry = new Date();

  expiry.setMinutes(
    expiry.getMinutes() + minutes
  );

  return expiry;
};

/*
|--------------------------------------------------------------------------
| Temporary Vendor Lock Expiry
|--------------------------------------------------------------------------
*/

const getTemporaryVendorReservationTime = (
  seconds = 30
) => {
  const expiry = new Date();

  expiry.setSeconds(
    expiry.getSeconds() + seconds
  );

  return expiry;
};

/*
|--------------------------------------------------------------------------
| Normalize Fare
|--------------------------------------------------------------------------
*/

const normalizeFare = (
  value
) => {
  const amount = Number(value);

  if (
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    throw new AppError(
      "Invalid fare amount",
      422,
      "INVALID_FARE"
    );
  }

  return Number(
    amount.toFixed(2)
  );
};

/*
|--------------------------------------------------------------------------
| Booking Status Response
|--------------------------------------------------------------------------
*/

const buildStatusResponse = (
  booking
) => {
  return {
    booking_id: booking.id,
    booking_number:
      booking.booking_number,
    status: booking.status,
    final_fare:
      booking.final_fare,
    vendor_id:
      booking.vendor_id,
    driver_id:
      booking.driver_id,
    vehicle_id:
      booking.vehicle_id,
    expires_at:
      booking.expires_at
  };
};

/*
|--------------------------------------------------------------------------
| Booking Summary
|--------------------------------------------------------------------------
*/

const buildBookingSummary = (
  booking
) => {
  return {
    id: booking.id,
    booking_number:
      booking.booking_number,

    service_type:
      booking.service_type,

    user: {
      id: booking.user_id,
      name:
        booking.user_name,
      mobile:
        booking.user_mobile
    },

    vendor: booking.vendor_id
      ? {
          id: booking.vendor_id,
          name:
            booking.vendor_name
        }
      : null,

    driver: booking.driver_id
      ? {
          id: booking.driver_id,
          name:
            booking.driver_name,
          mobile:
            booking.driver_mobile
        }
      : null,

    vehicle: booking.vehicle_id
      ? {
          id: booking.vehicle_id,
          registration_number:
            booking.registration_number,
          make:
            booking.vehicle_make,
          model:
            booking.vehicle_model,
          color:
            booking.vehicle_color
        }
      : null,

    route: {
      from_city:
        booking.from_city_name,
      to_city:
        booking.to_city_name
    },

    pickup_address:
      booking.pickup_address,

    drop_address:
      booking.drop_address,

    user_offered_fare:
      booking.user_offered_fare,

    final_fare:
      booking.final_fare,

    status:
      booking.status,

    created_at:
      booking.created_at
  };
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  validateServiceType,
  getBookingExpiryTime,
  getCounterOfferExpiryTime,
  getTemporaryVendorReservationTime,
  normalizeFare,
  buildStatusResponse,
  buildBookingSummary
};