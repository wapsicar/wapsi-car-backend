const express = require("express");

const controller = require(
  "../controllers/adminBookingAssignment.controller"
);

const {
  authenticate,
  requireAccountType
} = require(
  "../../../middlewares/authentication.middleware"
);

const {
  validate
} = require(
  "../../../middlewares/validate.middleware"
);

const {
  assignBookingSchema,
  getAssignmentByIdSchema,
  getAssignmentByBookingIdSchema
} = require(
  "../validations/bookingAssignment.validation"
);

const router = express.Router();

console.log(
  "ADMIN BOOKING ASSIGNMENT ROUTE HANDLERS",
  {
    authenticate:
      typeof authenticate,

    requireAccountType:
      typeof requireAccountType,

    adminMiddleware:
      typeof requireAccountType(
        "admin"
      ),

    assignBooking:
      typeof controller.assignBooking,

    reassignDriver:
      typeof controller.reassignDriver,

    changeVehicle:
      typeof controller.changeVehicle,

    cancelAssignment:
      typeof controller.cancelAssignment,

    completeAssignment:
      typeof controller.completeAssignment,

    getAssignmentByBookingId:
      typeof controller
        .getAssignmentByBookingId,

    getAssignmentById:
      typeof controller
        .getAssignmentById
  }
);

/*
|--------------------------------------------------------------------------
| Assign Driver & Vehicle to Booking
|--------------------------------------------------------------------------
*/

router.post(
  "/bookings/:bookingId/assign",
  authenticate,
  requireAccountType(
    "admin"
  ),
  validate(
    assignBookingSchema
  ),
  controller.assignBooking
);

/*
|--------------------------------------------------------------------------
| Reassign Driver
|--------------------------------------------------------------------------
*/

router.patch(
  "/bookings/:bookingId/reassign-driver",
  authenticate,
  requireAccountType(
    "admin"
  ),
  controller.reassignDriver
);

/*
|--------------------------------------------------------------------------
| Change Vehicle
|--------------------------------------------------------------------------
*/

router.patch(
  "/bookings/:bookingId/change-vehicle",
  authenticate,
  requireAccountType(
    "admin"
  ),
  controller.changeVehicle
);

/*
|--------------------------------------------------------------------------
| Cancel Assignment
|--------------------------------------------------------------------------
*/

router.patch(
  "/bookings/:bookingId/cancel-assignment",
  authenticate,
  requireAccountType(
    "admin"
  ),
  controller.cancelAssignment
);

/*
|--------------------------------------------------------------------------
| Complete Assignment
|--------------------------------------------------------------------------
*/

router.patch(
  "/bookings/:bookingId/complete-assignment",
  authenticate,
  requireAccountType(
    "admin"
  ),
  controller.completeAssignment
);

/*
|--------------------------------------------------------------------------
| Get Assignment by Booking ID
|--------------------------------------------------------------------------
*/

router.get(
  "/bookings/:bookingId/assignment",
  authenticate,
  requireAccountType(
    "admin"
  ),
  validate(
    getAssignmentByBookingIdSchema
  ),
  controller.getAssignmentByBookingId
);

/*
|--------------------------------------------------------------------------
| Get Assignment by Assignment ID
|--------------------------------------------------------------------------
*/

router.get(
  "/assignments/:assignmentId",
  authenticate,
  requireAccountType(
    "admin"
  ),
  validate(
    getAssignmentByIdSchema
  ),
  controller.getAssignmentById
);

module.exports = router;
