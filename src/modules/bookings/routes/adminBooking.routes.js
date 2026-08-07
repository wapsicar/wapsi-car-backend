const express = require(
  "express"
);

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
  reassignDriverSchema,
  changeVehicleSchema,
  cancelAssignmentSchema,
  completeAssignmentSchema,
  getAssignmentByIdSchema,
  getAssignmentByBookingIdSchema
} = require(
  "../validations/bookingAssignment.validation"
);

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Admin Assign Driver and Vehicle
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
| Admin Reassign Driver
|--------------------------------------------------------------------------
*/

router.patch(
  "/bookings/:bookingId/reassign-driver",
  authenticate,
  requireAccountType(
    "admin"
  ),
  validate(
    reassignDriverSchema
  ),
  controller.reassignDriver
);

/*
|--------------------------------------------------------------------------
| Admin Change Vehicle
|--------------------------------------------------------------------------
*/

router.patch(
  "/bookings/:bookingId/change-vehicle",
  authenticate,
  requireAccountType(
    "admin"
  ),
  validate(
    changeVehicleSchema
  ),
  controller.changeVehicle
);

/*
|--------------------------------------------------------------------------
| Admin Cancel Assignment
|--------------------------------------------------------------------------
*/

router.patch(
  "/bookings/:bookingId/cancel-assignment",
  authenticate,
  requireAccountType(
    "admin"
  ),
  validate(
    cancelAssignmentSchema
  ),
  controller.cancelAssignment
);

/*
|--------------------------------------------------------------------------
| Admin Complete Assignment
|--------------------------------------------------------------------------
*/

router.patch(
  "/bookings/:bookingId/complete-assignment",
  authenticate,
  requireAccountType(
    "admin"
  ),
  validate(
    completeAssignmentSchema
  ),
  controller.completeAssignment
);

/*
|--------------------------------------------------------------------------
| Admin Get Assignment by Booking ID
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
| Admin Get Assignment by Assignment ID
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