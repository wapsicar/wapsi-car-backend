const bookingAssignmentService = require(
  "../services/bookingAssignment.service"
);

/*
|--------------------------------------------------------------------------
| Resolve Authenticated Admin ID
|--------------------------------------------------------------------------
*/

const resolveAdminId = (
  req
) =>
  req.user?.id ??
  req.user?.adminId ??
  req.user?.userId;

/*
|--------------------------------------------------------------------------
| Admin Assign Booking
|--------------------------------------------------------------------------
*/

const assignBooking = async (
  req,
  res,
  next
) => {
  try {
    const bookingId =
      req.params.bookingId ??
      req.body.bookingId;

    const {
      vendorId,
      driverId,
      vehicleId,
      commissionAmount
    } = req.body;

    const result =
      await bookingAssignmentService
        .assignBooking({
          bookingId,
          vendorId,
          driverId,
          vehicleId,
          commissionAmount,
          assignedByType:
            "admin",
          assignedById:
            resolveAdminId(
              req
            )
        });

    return res.status(
      result.alreadyAssigned
        ? 200
        : 201
    ).json({
      success: true,

      message:
        result.alreadyAssigned
          ? "Booking is already assigned to the selected driver and vehicle"
          : "Booking assigned successfully",

      data:
        result
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Admin Reassign Driver
|--------------------------------------------------------------------------
*/

const reassignDriver = async (
  req,
  res,
  next
) => {
  try {
    const bookingId =
      req.params.bookingId;

    const {
      newDriverId
    } = req.body;

    const result =
      await bookingAssignmentService
        .reassignDriver({
          bookingId,
          newDriverId,
          assignedByType:
            "admin",
          assignedById:
            resolveAdminId(
              req
            )
        });

    return res.status(200).json({
      success: true,

      message:
        "Booking driver reassigned successfully",

      data:
        result
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Admin Change Vehicle
|--------------------------------------------------------------------------
*/

const changeVehicle = async (
  req,
  res,
  next
) => {
  try {
    const bookingId =
      req.params.bookingId;

    const {
      newVehicleId
    } = req.body;

    const result =
      await bookingAssignmentService
        .changeVehicle({
          bookingId,
          newVehicleId,
          assignedByType:
            "admin",
          assignedById:
            resolveAdminId(
              req
            )
        });

    return res.status(200).json({
      success: true,

      message:
        "Booking vehicle changed successfully",

      data:
        result
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Admin Cancel Assignment
|--------------------------------------------------------------------------
*/

const cancelAssignment = async (
  req,
  res,
  next
) => {
  try {
    const bookingId =
      req.params.bookingId ??
      req.body.bookingId;

    const result =
      await bookingAssignmentService
        .cancelAssignment({
          bookingId,
          cancelledByType:
            "admin",
          cancelledById:
            resolveAdminId(
              req
            )
        });

    return res.status(200).json({
      success: true,

      message:
        "Booking assignment cancelled successfully",

      data:
        result
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Admin Complete Assignment
|--------------------------------------------------------------------------
*/

const completeAssignment = async (
  req,
  res,
  next
) => {
  try {
    const bookingId =
      req.params.bookingId ??
      req.body.bookingId;

    const result =
      await bookingAssignmentService
        .completeAssignment({
          bookingId,
          completedByType:
            "admin",
          completedById:
            resolveAdminId(
              req
            )
        });

    return res.status(200).json({
      success: true,

      message:
        "Booking assignment completed successfully",

      data:
        result
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Get Assignment by ID
|--------------------------------------------------------------------------
*/

const getAssignmentById = async (
  req,
  res,
  next
) => {
  try {
    const assignment =
      await bookingAssignmentService
        .getAssignmentById(
          req.params.assignmentId
        );

    return res.status(200).json({
      success: true,

      message:
        "Booking assignment retrieved successfully",

      data: {
        assignment
      }
    });
  } catch (error) {
    return next(
      error
    );
  }
};

/*
|--------------------------------------------------------------------------
| Get Assignment by Booking ID
|--------------------------------------------------------------------------
*/

const getAssignmentByBookingId =
  async (
    req,
    res,
    next
  ) => {
    try {
      const assignment =
        await bookingAssignmentService
          .getAssignmentByBookingId(
            req.params.bookingId
          );

      return res.status(200).json({
        success: true,

        message:
          "Booking assignment retrieved successfully",

        data: {
          assignment
        }
      });
    } catch (error) {
      return next(
        error
      );
    }
  };

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  assignBooking,
  reassignDriver,
  changeVehicle,
  cancelAssignment,
  completeAssignment,
  getAssignmentById,
  getAssignmentByBookingId
};
