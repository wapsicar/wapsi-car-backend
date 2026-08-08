const { randomInt } = require("crypto");

const bookingRepository = require(
  "../repositories/booking.repository"
);

const {
  BOOKING_NUMBER_PREFIXES
} = require(
  "../../../constants/serviceType.constants"
);

/*
|--------------------------------------------------------------------------
| Booking Number Prefixes
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| Random Number Generator
|--------------------------------------------------------------------------
*/

const randomDigits = (length = 5) => {
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length) - 1;

  return randomInt(min, max + 1);
};

/*
|--------------------------------------------------------------------------
| Date Part
|--------------------------------------------------------------------------
*/

const getDatePart = () => {
  const now = new Date();

  const year = String(
    now.getFullYear()
  ).slice(-2);

  const month = String(
    now.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    now.getDate()
  ).padStart(2, "0");

  return `${year}${month}${day}`;
};

/*
|--------------------------------------------------------------------------
| Build Booking Number
|--------------------------------------------------------------------------
*/

const buildBookingNumber = (
  serviceType
) => {
  const prefix =
    BOOKING_NUMBER_PREFIXES[serviceType] || "BK";

  return `${prefix}-${getDatePart()}-${randomDigits(
    5
  )}`;
};

/*
|--------------------------------------------------------------------------
| Generate Unique Booking Number
|--------------------------------------------------------------------------
*/

const generateBookingNumber =
  async (
    serviceType,
    connection = null
  ) => {
    let bookingNumber;

    let exists = true;

    while (exists) {
      bookingNumber =
        buildBookingNumber(
          serviceType
        );

      exists =
        await bookingRepository.bookingNumberExists(
          bookingNumber,
          connection
        );
    }

    return bookingNumber;
  };

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  generateBookingNumber
};
