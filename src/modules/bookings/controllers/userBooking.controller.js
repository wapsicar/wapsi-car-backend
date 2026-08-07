"use strict";

const bookingCreationService = require(
  "../services/bookingCreation.service"
);

const AppError = require(
  "../../../utils/AppError"
);

/*
|--------------------------------------------------------------------------
| Resolve Authenticated User ID
|--------------------------------------------------------------------------
*/

const resolveUserId = (req) => {
  const userId =
    req.auth?.id ??
    req.user?.id ??
    req.user?.userId ??
    null;

  if (!userId) {
    throw new AppError(
      "Authenticated user ID is required",
      401,
      "USER_AUTHENTICATION_REQUIRED"
    );
  }

  return Number(userId);
};

/*
|--------------------------------------------------------------------------
| Success Response
|--------------------------------------------------------------------------
*/

const sendCreatedResponse = (
  res,
  message,
  data
) => {
  return res.status(201).json({
    success: true,
    message,
    data
  });
};

/*
|--------------------------------------------------------------------------
| Create Hourly Rental Booking
|--------------------------------------------------------------------------
*/

const createHourlyRentalBooking = async (
  req,
  res,
  next
) => {
  try {
    const booking =
      await bookingCreationService
        .createHourlyRentalBooking({
          userId:
            resolveUserId(req),
          ...req.body
        });

    return sendCreatedResponse(
      res,
      "Hourly rental booking created successfully",
      booking
    );
  } catch (error) {
    return next(error);
  }
};

/*
|--------------------------------------------------------------------------
| Create Airport Pick/Drop Booking
|--------------------------------------------------------------------------
*/

const createAirportBooking = async (
  req,
  res,
  next
) => {
  try {
    const booking =
      await bookingCreationService
        .createAirportBooking({
          userId:
            resolveUserId(req),
          ...req.body
        });

    return sendCreatedResponse(
      res,
      "Airport booking created successfully",
      booking
    );
  } catch (error) {
    return next(error);
  }
};

/*
|--------------------------------------------------------------------------
| Create City-to-City Booking
|--------------------------------------------------------------------------
*/

const createCityToCityBooking = async (
  req,
  res,
  next
) => {
  try {
    const booking =
      await bookingCreationService
        .createCityToCityBooking({
          userId:
            resolveUserId(req),
          ...req.body
        });

    return sendCreatedResponse(
      res,
      "City-to-city booking created successfully",
      booking
    );
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createHourlyRentalBooking,
  createAirportBooking,
  createCityToCityBooking
};
