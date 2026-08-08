const database = require("../../src/config/database");

const {
  hashPassword
} = require("../../src/services/password.service");
const { getDemoPassword } = require("./demoCredential");

/*
|--------------------------------------------------------------------------
| Seed Test Driver
|--------------------------------------------------------------------------
*/

const seedDriver = async () => {
  const email = "driver@wapsicar.com";
  const mobile = "03005556666";
  const cnic = "42101-7654321-9";
  const licenceNumber = "DL-KHI-2026-001";
  const password = getDemoPassword("SEED_DRIVER_PASSWORD", "Driver@12345");

  return database.transaction(async (connection) => {
    /*
    |--------------------------------------------------------------------------
    | Find Test Vendor
    |--------------------------------------------------------------------------
    */

    const [vendors] = await connection.execute(
      `
        SELECT
          id,
          city_id
        FROM vendors
        WHERE email = ?
          AND status = 'active'
          AND deleted_at IS NULL
        LIMIT 1
      `,
      ["vendor@wapsicar.com"]
    );

    if (!vendors.length) {
      throw new Error(
        "Test vendor not found. Run vendor seeder first."
      );
    }

    const vendorId = vendors[0].id;
    const cityId = vendors[0].city_id;

    /*
    |--------------------------------------------------------------------------
    | Check Existing Driver
    |--------------------------------------------------------------------------
    */

    const [existingDrivers] = await connection.execute(
      `
        SELECT id
        FROM drivers
        WHERE email = ?
           OR mobile = ?
           OR cnic = ?
           OR driving_licence_number = ?
        LIMIT 1
      `,
      [
        email,
        mobile,
        cnic,
        licenceNumber
      ]
    );

    let driverId;

    if (existingDrivers.length) {
      driverId = existingDrivers[0].id;

      const passwordHash = await hashPassword(
        password
      );

      await connection.execute(
        `
          UPDATE drivers
          SET
            vendor_id = ?,
            full_name = ?,
            father_name = ?,
            mobile = ?,
            email = ?,
            password_hash = ?,
            cnic = ?,
            cnic_expiry_date = ?,
            driving_licence_number = ?,
            licence_expiry_date = ?,
            address = ?,
            city_id = ?,
            status = 'approved',
            availability_status = 'offline',
            approved_at = COALESCE(
              approved_at,
              NOW()
            ),
            updated_at = NOW(),
            deleted_at = NULL
          WHERE id = ?
        `,
        [
          vendorId,
          "Wapsi Car Test Driver",
          "Test Driver Father",
          mobile,
          email,
          passwordHash,
          cnic,
          "2030-12-31",
          licenceNumber,
          "2030-12-31",
          "Gulshan-e-Iqbal, Karachi",
          cityId,
          driverId
        ]
      );

      console.log(
        `Test driver already existed and was updated. Driver ID: ${driverId}`
      );
    } else {
      const passwordHash = await hashPassword(
        password
      );

      const [driverResult] =
        await connection.execute(
          `
            INSERT INTO drivers (
              vendor_id,
              full_name,
              father_name,
              mobile,
              email,
              password_hash,
              cnic,
              cnic_expiry_date,
              driving_licence_number,
              licence_expiry_date,
              address,
              city_id,
              profile_image_url,
              status,
              availability_status,
              approved_at,
              created_at,
              updated_at
            )
            VALUES (
              ?,
              ?,
              ?,
              ?,
              ?,
              ?,
              ?,
              ?,
              ?,
              ?,
              ?,
              ?,
              NULL,
              'approved',
              'offline',
              NOW(),
              NOW(),
              NOW()
            )
          `,
          [
            vendorId,
            "Wapsi Car Test Driver",
            "Test Driver Father",
            mobile,
            email,
            passwordHash,
            cnic,
            "2030-12-31",
            licenceNumber,
            "2030-12-31",
            "Gulshan-e-Iqbal, Karachi",
            cityId
          ]
        );

      driverId = driverResult.insertId;

      console.log(
        `Test driver created successfully. Driver ID: ${driverId}`
      );
    }

    console.log("--------------------------------------");
    console.log("Driver seed completed");
    console.log(`Email: ${email}`);
    console.log(`Mobile: ${mobile}`);
    console.log(`Vendor ID: ${vendorId}`);
    console.log("--------------------------------------");

    return driverId;
  });
};

module.exports = seedDriver;
