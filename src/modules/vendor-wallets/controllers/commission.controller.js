"use strict";

const commissionService = require(
  "../services/commission.service"
);

/*
|--------------------------------------------------------------------------
| Calculate Commission Preview
|--------------------------------------------------------------------------
|
| Commission calculation preview ke liye.
| Is endpoint se wallet debit nahi hota.
|
*/

const calculateCommission = async (
  req,
  res,
  next
) => {
  try {
    const {
      fare,
      commissionType,
      commissionValue
    } = req.body;

    const commission =
      commissionService
        .calculateCommission({
          fare,
          commissionType,
          commissionValue
        });

    return res.status(200).json({
      success: true,
      message:
        "Commission calculated successfully",
      data: {
        commission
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
| Get Applicable Commission Rule
|--------------------------------------------------------------------------
|
| Commission rule priority:
|
| 1. vendor + service + vehicle type
| 2. vendor + service
| 3. vendor + vehicle type
| 4. vendor
| 5. service + vehicle type
| 6. service
| 7. vehicle type
| 8. default rule
|
*/

const getApplicableCommissionRule =
  async (
    req,
    res,
    next
  ) => {
    try {
      const vendorId =
        req.query.vendorId ??
        req.params.vendorId;

      const serviceId =
        req.query.serviceId;

      const vehicleTypeId =
        req.query.vehicleTypeId;

      const rule =
        await commissionService
          .getApplicableCommissionRule({
            vendorId,
            serviceId,
            vehicleTypeId
          });

      return res.status(200).json({
        success: true,
        message:
          rule
            ? "Applicable commission rule fetched successfully"
            : "No applicable commission rule found",
        data: {
          rule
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
| Get Booking Commission Preview
|--------------------------------------------------------------------------
|
| Applicable rule resolve karke booking fare par commission calculate karta hai.
| Is operation mein wallet debit nahi hota.
|
*/

const getBookingCommission =
  async (
    req,
    res,
    next
  ) => {
    try {
      const {
        vendorId,
        serviceId,
        vehicleTypeId,
        fare
      } = req.body;

      const commission =
        await commissionService
          .getBookingCommission({
            vendorId,
            serviceId,
            vehicleTypeId,
            fare
          });

      return res.status(200).json({
        success: true,
        message:
          "Booking commission calculated successfully",
        data: {
          commission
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
| Validate Vendor Wallet Balance
|--------------------------------------------------------------------------
|
| Wallet ko lock karna transaction connection mangta hai, isliye public
| controller se validateWalletBalance() directly expose nahi kiya gaya.
|
| Actual wallet validation deductCommission() ke transaction ke andar hoti hai.
|
*/

/*
|--------------------------------------------------------------------------
| Deduct Commission and Confirm Assignment
|--------------------------------------------------------------------------
|
| Driver accept flow:
|
| 1. Booking lock
| 2. Booking/vendor validation
| 3. Commission rule lookup
| 4. Commission calculation
| 5. Vendor wallet lock
| 6. Balance validation
| 7. Commission deduction
| 8. Wallet transaction insert
| 9. Booking assignment confirmation
| 10. Database commit
|
*/

const deductCommission = async (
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
      vehicleId
    } = req.body;

    const result =
      await commissionService
        .deductCommission({
          bookingId,
          vendorId,
          driverId,
          vehicleId
        });

    let message =
      "Commission deducted and booking assignment confirmed successfully";

    if (
      result.alreadyConfirmed
    ) {
      message =
        "Booking assignment was already confirmed";
    } else if (
      result.alreadyDeducted
    ) {
      message =
        "Existing commission deduction found and booking assignment confirmed";
    } else if (
      result.zeroCommission
    ) {
      message =
        "Booking assignment confirmed with zero commission";
    }

    return res.status(
      result.alreadyConfirmed
        ? 200
        : 201
    ).json({
      success: true,
      message,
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
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  calculateCommission,

  getApplicableCommissionRule,

  getBookingCommission,

  deductCommission
};