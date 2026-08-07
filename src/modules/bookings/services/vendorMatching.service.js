const vendorMatchingRepository = require(
  "../repositories/vendorMatching.repository"
);

const AppError = require(
  "../../../utils/AppError"
);

/*
|--------------------------------------------------------------------------
| Vendor Matching Service
|--------------------------------------------------------------------------
| Responsibilities:
|
| - Booking ke liye eligible vendors find karna
| - Repository result normalize karna
| - Duplicate vendors remove karna
| - Final business eligibility verify karna
| - Specific vendor eligibility confirm karna
|
| Is service mein:
| - Booking create nahi hogi
| - Vendor request insert nahi hogi
| - Socket event emit nahi hoga
| - Wallet deduction nahi hogi
|--------------------------------------------------------------------------
*/

/*
|--------------------------------------------------------------------------
| Normalize Positive Integer
|--------------------------------------------------------------------------
*/

const normalizePositiveInteger = (
  value,
  fieldName
) => {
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
      "INVALID_VENDOR_MATCHING_PARAMETER",
      {
        field:
          fieldName,
        value
      }
    );
  }

  return normalizedValue;
};

/*
|--------------------------------------------------------------------------
| Normalize Optional Positive Integer
|--------------------------------------------------------------------------
*/

const normalizeOptionalPositiveInteger = (
  value,
  fieldName
) => {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return null;
  }

  return normalizePositiveInteger(
    value,
    fieldName
  );
};

/*
|--------------------------------------------------------------------------
| Normalize Decimal Amount
|--------------------------------------------------------------------------
*/

const normalizeAmount = (
  value,
  fallback = 0
) => {
  const normalizedValue =
    Number(value);

  if (
    !Number.isFinite(
      normalizedValue
    )
  ) {
    return Number(fallback);
  }

  return Number(
    normalizedValue.toFixed(2)
  );
};

/*
|--------------------------------------------------------------------------
| Normalize Count
|--------------------------------------------------------------------------
*/

const normalizeCount = (
  value
) => {
  const normalizedValue =
    Number(value);

  if (
    !Number.isFinite(
      normalizedValue
    ) ||
    normalizedValue < 0
  ) {
    return 0;
  }

  return Math.floor(
    normalizedValue
  );
};

/*
|--------------------------------------------------------------------------
| Normalize Vendor Record
|--------------------------------------------------------------------------
| Repository implementation ke future changes ko safely support karta hai.
| Wallet balance ke common possible aliases handle kiye gaye hain.
|--------------------------------------------------------------------------
*/

const normalizeVendorRecord = (
  vendor
) => {
  if (
    !vendor ||
    typeof vendor !== "object"
  ) {
    return null;
  }

  const vendorId =
    Number(
      vendor.vendor_id ??
      vendor.id
    );

  if (
    !Number.isInteger(
      vendorId
    ) ||
    vendorId <= 0
  ) {
    return null;
  }

  const walletBalance =
    normalizeAmount(
      vendor.wallet_balance ??
      vendor.balance ??
      vendor.current_balance ??
      0
    );

  const minimumWalletBalance =
    normalizeAmount(
      vendor.minimum_wallet_balance ??
      0
    );

  const availableDriverCount =
    normalizeCount(
      vendor.available_driver_count ??
      vendor.driver_count ??
      0
    );

  const availableVehicleCount =
    normalizeCount(
      vendor.available_vehicle_count ??
      vendor.vehicle_count ??
      0
    );

  return {
    vendor_id:
      vendorId,

    vendor_name:
      vendor.vendor_name ||
      null,

    owner_name:
      vendor.owner_name ||
      null,

    mobile:
      vendor.mobile ||
      null,

    alternate_mobile:
      vendor.alternate_mobile ||
      null,

    email:
      vendor.email ||
      null,

    logo_url:
      vendor.logo_url ||
      null,

    city_id:
      vendor.city_id
        ? Number(
            vendor.city_id
          )
        : null,

    status:
      vendor.status ||
      vendor.vendor_status ||
      "active",

    service_id:
      vendor.service_id
        ? Number(
            vendor.service_id
          )
        : null,

    service_status:
      vendor.service_status ||
      "active",

    service_city_id:
      vendor.service_city_id ??
      vendor.city_id ??
      null,

    vehicle_type_id:
      vendor.vehicle_type_id
        ? Number(
            vendor.vehicle_type_id
          )
        : null,

    wallet_status:
      vendor.wallet_status ||
      "active",

    wallet_balance:
      walletBalance,

    minimum_wallet_balance:
      minimumWalletBalance,

    commission_percentage:
      normalizeAmount(
        vendor.commission_percentage ??
        0
      ),

    available_driver_count:
      availableDriverCount,

    available_vehicle_count:
      availableVehicleCount,

    wallet_requirement_met:
      walletBalance >=
      minimumWalletBalance,

    has_available_driver:
      availableDriverCount > 0,

    has_available_vehicle:
      availableVehicleCount > 0
  };
};

/*
|--------------------------------------------------------------------------
| Remove Duplicate Vendors
|--------------------------------------------------------------------------
*/

const removeDuplicateVendors = (
  vendors
) => {
  const vendorMap =
    new Map();

  vendors.forEach(
    (vendor) => {
      if (
        !vendor ||
        !vendor.vendor_id
      ) {
        return;
      }

      const existingVendor =
        vendorMap.get(
          vendor.vendor_id
        );

      if (!existingVendor) {
        vendorMap.set(
          vendor.vendor_id,
          vendor
        );

        return;
      }

      /*
      |--------------------------------------------------------------------------
      | Duplicate JOIN rows ki surat mein counts ka highest value retain hoga.
      |--------------------------------------------------------------------------
      */

      vendorMap.set(
        vendor.vendor_id,
        {
          ...existingVendor,

          available_driver_count:
            Math.max(
              existingVendor
                .available_driver_count,
              vendor
                .available_driver_count
            ),

          available_vehicle_count:
            Math.max(
              existingVendor
                .available_vehicle_count,
              vendor
                .available_vehicle_count
            ),

          has_available_driver:
            existingVendor
              .has_available_driver ||
            vendor
              .has_available_driver,

          has_available_vehicle:
            existingVendor
              .has_available_vehicle ||
            vendor
              .has_available_vehicle
        }
      );
    }
  );

  return Array.from(
    vendorMap.values()
  );
};

/*
|--------------------------------------------------------------------------
| Check Final Vendor Eligibility
|--------------------------------------------------------------------------
*/

const isVendorEligible = (
  vendor,
  {
    requireAvailableDriver = true,
    requireAvailableVehicle = true,
    requireMinimumWalletBalance = true
  } = {}
) => {
  if (!vendor) {
    return false;
  }

  if (
    vendor.status !== "active"
  ) {
    return false;
  }

  if (
    vendor.service_status &&
    vendor.service_status !==
      "active"
  ) {
    return false;
  }

  if (
    vendor.wallet_status &&
    vendor.wallet_status !==
      "active"
  ) {
    return false;
  }

  if (
    requireMinimumWalletBalance &&
    !vendor.wallet_requirement_met
  ) {
    return false;
  }

  if (
    requireAvailableDriver &&
    !vendor.has_available_driver
  ) {
    return false;
  }

  if (
    requireAvailableVehicle &&
    !vendor.has_available_vehicle
  ) {
    return false;
  }

  return true;
};

/*
|--------------------------------------------------------------------------
| Validate Matching Parameters
|--------------------------------------------------------------------------
*/

const validateMatchingParameters = ({
  serviceId,
  cityId,
  vehicleTypeId
}) => {
  return {
    serviceId:
      normalizePositiveInteger(
        serviceId,
        "Service ID"
      ),

    cityId:
      normalizePositiveInteger(
        cityId,
        "City ID"
      ),

    vehicleTypeId:
      normalizePositiveInteger(
        vehicleTypeId,
        "Vehicle type ID"
      )
  };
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
    vehicleTypeId,

    requireAvailableDriver = true,
    requireAvailableVehicle = true,
    requireMinimumWalletBalance = true
  },
  connection = null
) => {
  const matchingParameters =
    validateMatchingParameters({
      serviceId,
      cityId,
      vehicleTypeId
    });

  const repositoryVendors =
    await vendorMatchingRepository
      .findEligibleVendors(
        matchingParameters,
        connection
      );

  if (
    !Array.isArray(
      repositoryVendors
    ) ||
    repositoryVendors.length === 0
  ) {
    return [];
  }

  const normalizedVendors =
    repositoryVendors
      .map(
        normalizeVendorRecord
      )
      .filter(Boolean);

  const uniqueVendors =
    removeDuplicateVendors(
      normalizedVendors
    );

  return uniqueVendors.filter(
    (vendor) =>
      isVendorEligible(
        vendor,
        {
          requireAvailableDriver,
          requireAvailableVehicle,
          requireMinimumWalletBalance
        }
      )
  );
};

/*
|--------------------------------------------------------------------------
| Build Vendor Matching Result
|--------------------------------------------------------------------------
*/

const buildMatchingResult = async (
  parameters,
  connection = null
) => {
  const vendors =
    await findEligibleVendors(
      parameters,
      connection
    );

  const vendorIds =
    vendors.map(
      (vendor) =>
        vendor.vendor_id
    );

  return {
    eligible:
      vendors.length > 0,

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
| Booking create hone ke liye kam az kam ek eligible vendor required ho to
| booking creation service is method ko use karegi.
|--------------------------------------------------------------------------
*/

const requireEligibleVendors = async (
  parameters,
  connection = null
) => {
  const result =
    await buildMatchingResult(
      parameters,
      connection
    );

  if (!result.eligible) {
    throw new AppError(
      "No eligible vendor is currently available for this booking",
      404,
      "NO_ELIGIBLE_VENDOR_AVAILABLE",
      {
        service_id:
          Number(
            parameters.serviceId
          ),

        city_id:
          Number(
            parameters.cityId
          ),

        vehicle_type_id:
          Number(
            parameters.vehicleTypeId
          )
      }
    );
  }

  return result;
};

/*
|--------------------------------------------------------------------------
| Find Specific Eligible Vendor
|--------------------------------------------------------------------------
*/

const findEligibleVendorById = async (
  {
    vendorId,
    serviceId,
    cityId,
    vehicleTypeId,

    requireAvailableDriver = true,
    requireAvailableVehicle = true,
    requireMinimumWalletBalance = true
  },
  connection = null
) => {
  const normalizedVendorId =
    normalizePositiveInteger(
      vendorId,
      "Vendor ID"
    );

  const vendors =
    await findEligibleVendors(
      {
        serviceId,
        cityId,
        vehicleTypeId,
        requireAvailableDriver,
        requireAvailableVehicle,
        requireMinimumWalletBalance
      },
      connection
    );

  return (
    vendors.find(
      (vendor) =>
        vendor.vendor_id ===
        normalizedVendorId
    ) ||
    null
  );
};

/*
|--------------------------------------------------------------------------
| Require Specific Eligible Vendor
|--------------------------------------------------------------------------
*/

const requireEligibleVendorById =
  async (
    parameters,
    connection = null
  ) => {
    const vendor =
      await findEligibleVendorById(
        parameters,
        connection
      );

    if (!vendor) {
      throw new AppError(
        "Vendor is not eligible for this booking",
        403,
        "VENDOR_NOT_ELIGIBLE_FOR_BOOKING",
        {
          vendor_id:
            Number(
              parameters.vendorId
            ),

          service_id:
            Number(
              parameters.serviceId
            ),

          city_id:
            Number(
              parameters.cityId
            ),

          vehicle_type_id:
            Number(
              parameters.vehicleTypeId
            )
        }
      );
    }

    return vendor;
  };

/*
|--------------------------------------------------------------------------
| Validate Vendor Supports City
|--------------------------------------------------------------------------
*/

const validateVendorCitySupport =
  async (
    {
      vendorId,
      cityId
    },
    connection = null
  ) => {
    const normalizedVendorId =
      normalizePositiveInteger(
        vendorId,
        "Vendor ID"
      );

    const normalizedCityId =
      normalizePositiveInteger(
        cityId,
        "City ID"
      );

    const supportsCity =
      await vendorMatchingRepository
        .vendorSupportsCity(
          {
            vendorId:
              normalizedVendorId,

            cityId:
              normalizedCityId
          },
          connection
        );

    if (!supportsCity) {
      throw new AppError(
        "Vendor does not provide service in the selected city",
        403,
        "VENDOR_CITY_NOT_SUPPORTED",
        {
          vendor_id:
            normalizedVendorId,

          city_id:
            normalizedCityId
        }
      );
    }

    return true;
  };

/*
|--------------------------------------------------------------------------
| Validate Vendor Supports Vehicle Type
|--------------------------------------------------------------------------
*/

const validateVendorVehicleTypeSupport =
  async (
    {
      vendorId,
      vehicleTypeId
    },
    connection = null
  ) => {
    const normalizedVendorId =
      normalizePositiveInteger(
        vendorId,
        "Vendor ID"
      );

    const normalizedVehicleTypeId =
      normalizePositiveInteger(
        vehicleTypeId,
        "Vehicle type ID"
      );

    const supportsVehicleType =
      await vendorMatchingRepository
        .vendorSupportsVehicle(
          {
            vendorId:
              normalizedVendorId,

            vehicleTypeId:
              normalizedVehicleTypeId
          },
          connection
        );

    if (!supportsVehicleType) {
      throw new AppError(
        "Vendor does not support the selected vehicle type",
        403,
        "VENDOR_VEHICLE_TYPE_NOT_SUPPORTED",
        {
          vendor_id:
            normalizedVendorId,

          vehicle_type_id:
            normalizedVehicleTypeId
        }
      );
    }

    return true;
  };

/*
|--------------------------------------------------------------------------
| Get Vendor Matching Summary
|--------------------------------------------------------------------------
*/

const getVendorMatchingSummary =
  async (
    {
      serviceId,
      cityId,
      vehicleTypeId
    },
    connection = null
  ) => {
    const result =
      await buildMatchingResult(
        {
          serviceId,
          cityId,
          vehicleTypeId,

          requireAvailableDriver:
            false,

          requireAvailableVehicle:
            false,

          requireMinimumWalletBalance:
            false
        },
        connection
      );

    const summary = {
      total_matched_vendors:
        result.vendors.length,

      fully_eligible_vendors:
        0,

      wallet_ineligible_vendors:
        0,

      no_available_driver_vendors:
        0,

      no_available_vehicle_vendors:
        0
    };

    result.vendors.forEach(
      (vendor) => {
        const fullyEligible =
          isVendorEligible(
            vendor
          );

        if (fullyEligible) {
          summary
            .fully_eligible_vendors += 1;
        }

        if (
          !vendor.wallet_requirement_met
        ) {
          summary
            .wallet_ineligible_vendors += 1;
        }

        if (
          !vendor.has_available_driver
        ) {
          summary
            .no_available_driver_vendors += 1;
        }

        if (
          !vendor.has_available_vehicle
        ) {
          summary
            .no_available_vehicle_vendors += 1;
        }
      }
    );

    return {
      ...summary,

      vendor_ids:
        result.vendor_ids
    };
  };

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  normalizeVendorRecord,
  isVendorEligible,

  findEligibleVendors,
  buildMatchingResult,
  requireEligibleVendors,

  findEligibleVendorById,
  requireEligibleVendorById,

  validateVendorCitySupport,
  validateVendorVehicleTypeSupport,

  getVendorMatchingSummary
};