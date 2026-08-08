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
const { requireEditPermission, requireViewPermission } = require("../../../middlewares/permission.middleware");

const {
  assignBookingSchema,
  getAssignmentByIdSchema,
  getAssignmentByBookingIdSchema
} = require(
  "../validations/bookingAssignment.validation"
);

const router = express.Router();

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
  requireEditPermission("bookings"),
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
  requireEditPermission("bookings"),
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
  requireEditPermission("bookings"),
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
  requireEditPermission("bookings"),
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
  requireEditPermission("bookings"),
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
  requireViewPermission("bookings"),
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
  requireViewPermission("bookings"),
  validate(
    getAssignmentByIdSchema
  ),
  controller.getAssignmentById
);

module.exports = router;
