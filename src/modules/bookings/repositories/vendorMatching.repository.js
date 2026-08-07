const database = require("../../../config/database");

/*
|--------------------------------------------------------------------------
| Database Executor
|--------------------------------------------------------------------------
*/

const getExecutor = (connection = null) => {
  return connection || database.getPool();
};

/*
|--------------------------------------------------------------------------
| Find Eligible Vendors
|--------------------------------------------------------------------------
| Conditions:
| - Vendor active
| - Wallet active
| - Service enabled
| - City supported
| - Vehicle type supported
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
  const executor = getExecutor(connection);

  const [rows] = await executor.execute(
    `
    SELECT DISTINCT

      v.id,
      v.vendor_name,
      v.owner_name,
      v.mobile,
      v.email,
      v.logo_url,

      vw.current_balance,

      vs.service_id,

      vsc.city_id,

      vvt.vehicle_type_id

    FROM vendors v

    INNER JOIN vendor_wallets vw
      ON vw.vendor_id = v.id

    INNER JOIN vendor_services vs
      ON vs.vendor_id = v.id

    INNER JOIN vendor_service_cities vsc
      ON vsc.vendor_service_id = vs.id

    INNER JOIN vendor_vehicle_types vvt
      ON vvt.vendor_service_id = vs.id

    WHERE

      v.status = 'active'

      AND vw.status = 'active'

      AND vs.status = 'active'

      AND vs.service_id = ?

      AND vsc.city_id = ?

      AND vvt.vehicle_type_id = ?

    ORDER BY
      v.id ASC
    `,
    [
      serviceId,
      cityId,
      vehicleTypeId
    ]
  );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Get Vendor By ID
|--------------------------------------------------------------------------
*/

const findVendorById = async (
  vendorId,
  connection = null
) => {
  const executor = getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
      SELECT
        *
      FROM vendors
      WHERE id=?
      LIMIT 1
      `,
      [vendorId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Check Vendor Supports City
|--------------------------------------------------------------------------
*/

const vendorSupportsCity =
  async (
    {
      vendorId,
      cityId
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [rows] =
      await executor.execute(
        `
        SELECT id
        FROM vendor_service_cities
        WHERE vendor_id=?
          AND city_id=?
        LIMIT 1
        `,
        [
          vendorId,
          cityId
        ]
      );

    return rows.length > 0;
  };

/*
|--------------------------------------------------------------------------
| Check Vendor Supports Vehicle
|--------------------------------------------------------------------------
*/

const vendorSupportsVehicle =
  async (
    {
      vendorId,
      vehicleTypeId
    },
    connection = null
  ) => {
    const executor =
      getExecutor(connection);

    const [rows] =
      await executor.execute(
        `
        SELECT id
        FROM vendor_vehicle_types
        WHERE vendor_id=?
          AND vehicle_type_id=?
        LIMIT 1
        `,
        [
          vendorId,
          vehicleTypeId
        ]
      );

    return rows.length > 0;
  };

/*
|--------------------------------------------------------------------------
| Count Eligible Vendors
|--------------------------------------------------------------------------
*/

const countEligibleVendors =
  async (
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

    return vendors.length;
  };

module.exports = {
  findEligibleVendors,

  findVendorById,

  vendorSupportsCity,

  vendorSupportsVehicle,

  countEligibleVendors
};