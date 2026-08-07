const bookingRepository = require(
  "../repositories/booking.repository"
);

const AppError = require(
  "../../../utils/AppError"
);

/*
|--------------------------------------------------------------------------
| Positive Integer Helper
|--------------------------------------------------------------------------
*/

const isPositiveInteger = (value) => {
  const number = Number(value);

  return (
    Number.isInteger(number) &&
    number > 0
  );
};

/*
|--------------------------------------------------------------------------
| Normalize Money
|--------------------------------------------------------------------------
*/

const normalizeMoney = (value) => {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return 0;
  }

  return Number(amount.toFixed(2));
};

/*
|--------------------------------------------------------------------------
| Validate Eligibility Parameters
|--------------------------------------------------------------------------
*/

const validateEligibilityParameters = ({
  serviceId,
  cityId,
  vehicleTypeId
}) => {
  if (!isPositiveInteger(serviceId)) {
    throw new AppError(
      "Valid service ID is required",
      422,
      "INVALID_SERVICE_ID"
    );
  }

  if (!isPositiveInteger(cityId)) {
    throw new AppError(
      "Valid pickup city ID is required",
      422,
      "INVALID_CITY_ID"
    );
  }

  if (!isPositiveInteger(vehicleTypeId)) {
    throw new AppError(
      "Valid vehicle type ID is required",
      422,
      "INVALID_VEHICLE_TYPE_ID"
    );
  }

  return {
    serviceId: Number(serviceId),
    cityId: Number(cityId),
    vehicleTypeId: Number(vehicleTypeId)
  };
};

/*
|--------------------------------------------------------------------------
| Normalize Eligible Vendor
|--------------------------------------------------------------------------
*/

const normalizeEligibleVendor = (
  vendor
) => {
  const walletBalance = normalizeMoney(
    vendor.wallet_balance
  );

  const minimumWalletBalance =
    normalizeMoney(
      vendor.minimum_wallet_balance
    );

  return {
    vendor_id: Number(
      vendor.vendor_id
    ),

    vendor_name:
      vendor.vendor_name,

    owner_name:
      vendor.owner_name || null,

    mobile:
      vendor.mobile || null,

    email:
      vendor.email || null,

    city_id:
      vendor.city_id
        ? Number(vendor.city_id)
        : null,

    commission_percentage:
      normalizeMoney(
        vendor.commission_percentage
      ),

    minimum_wallet_balance:
      minimumWalletBalance,

    wallet_balance:
      walletBalance,

    available_driver_count:
      Number(
        vendor.available_driver_count || 0
      ),

    available_vehicle_count:
      Number(
        vendor.available_vehicle_count || 0
      ),

    wallet_requirement_met:
      walletBalance >= minimumWalletBalance
  };
};

/*
|--------------------------------------------------------------------------
| Validate Eligible Vendor Record
|--------------------------------------------------------------------------
| Repository query already filters most conditions.
| Helper performs a final safety check before broadcasting.
*/

const isVendorEligible = (
  vendor
) => {
  if (!vendor) {
    return false;
  }

  if (
    !isPositiveInteger(
      vendor.vendor_id
    )
  ) {
    return false;
  }

  if (
    Number(
      vendor.available_driver_count || 0
    ) < 1
  ) {
    return false;
  }

  if (
    Number(
      vendor.available_vehicle_count || 0
    ) < 1
  ) {
    return false;
  }

  if (
    Number(vendor.wallet_balance || 0) <
    Number(
      vendor.minimum_wallet_balance || 0
    )
  ) {
    return false;
  }

  return true;
};

/*
|--------------------------------------------------------------------------
| Remove Duplicate Vendors
|--------------------------------------------------------------------------
*/

const removeDuplicateVendors = (
  vendors
) => {
  const uniqueVendors = new Map();

  vendors.forEach((vendor) => {
    if (
      !uniqueVendors.has(
        vendor.vendor_id
      )
    ) {
      uniqueVendors.set(
        vendor.vendor_id,
        vendor
      );
    }
  });

  return Array.from(
    uniqueVendors.values()
  );
};

/*
|--------------------------------------------------------------------------
| Find Eligible Vendors
|--------------------------------------------------------------------------
*/

const findEligibleVendors = async (
  {
    serviceId,
    cityId,
    vehicleTypeId
  },
  connection = null
) => {
  const parameters =
    validateEligibilityParameters({
      serviceId,
      cityId,
      vehicleTypeId
    });

  const vendors =
    await bookingRepository
      .findEligibleVendors(
        parameters,
        connection
      );

  if (!Array.isArray(vendors)) {
    return [];
  }

  const normalizedVendors =
    vendors.map(
      normalizeEligibleVendor
    );

  const eligibleVendors =
    normalizedVendors.filter(
      isVendorEligible
    );

  return removeDuplicateVendors(
    eligibleVendors
  );
};

/*
|--------------------------------------------------------------------------
| Build Eligibility Result
|--------------------------------------------------------------------------
*/

const buildEligibilityResult = async (
  {
    serviceId,
    cityId,
    vehicleTypeId
  },
  connection = null
) => {
  const vendors =
    await findEligibleVendors(
      {
        serviceId,
        cityId,
        vehicleTypeId
      },
      connection
    );

  const vendorIds = vendors.map(
    (vendor) => vendor.vendor_id
  );

  return {
    eligible: vendors.length > 0,

    total_eligible_vendors:
      vendors.length,

    vendor_ids:
      vendorIds,

    vendors
  };
};

/*
|--------------------------------------------------------------------------
| Require Eligible Vendors
|--------------------------------------------------------------------------
| Booking creation ke waqt no vendor milne par service is helper ko use kar
| sakti hai. Business decision ke mutabiq booking save karke waiting state
| rakhni ho to buildEligibilityResult directly use kiya ja sakta hai.
*/

const requireEligibleVendors = async (
  {
    serviceId,
    cityId,
    vehicleTypeId
  },
  connection = null
) => {
  const result =
    await buildEligibilityResult(
      {
        serviceId,
        cityId,
        vehicleTypeId
      },
      connection
    );

  if (!result.eligible) {
    throw new AppError(
      "No eligible vendor is currently available for this booking",
      404,
      "NO_ELIGIBLE_VENDOR"
    );
  }

  return result;
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  validateEligibilityParameters,
  normalizeEligibleVendor,
  isVendorEligible,
  findEligibleVendors,
  buildEligibilityResult,
  requireEligibleVendors
};