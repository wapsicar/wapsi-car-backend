const database = require("../../src/config/database");

const {
  hashPassword
} = require("../../src/services/password.service");
const { getDemoPassword } = require("./demoCredential");

const seedVendor = async () => {
  const email = "vendor@wapsicar.com";
  const mobile = "03001112222";
  const cnic = "42101-1234567-1";
  const password = getDemoPassword("SEED_VENDOR_PASSWORD", "Vendor@12345");

  return database.transaction(async (connection) => {
    /*
    |--------------------------------------------------------------------------
    | Find Karachi City
    |--------------------------------------------------------------------------
    */

    const [cities] = await connection.execute(
      `
        SELECT id
        FROM cities
        WHERE city_name = ?
          AND status = 'active'
        LIMIT 1
      `,
      ["Karachi"]
    );

    if (!cities.length) {
      throw new Error("Karachi city not found");
    }

    const cityId = cities[0].id;

    /*
    |--------------------------------------------------------------------------
    | Check Existing Vendor
    |--------------------------------------------------------------------------
    */

    const [existingVendors] = await connection.execute(
      `
        SELECT id
        FROM vendors
        WHERE email = ?
           OR mobile = ?
           OR cnic = ?
        LIMIT 1
      `,
      [email, mobile, cnic]
    );

    let vendorId;

    if (existingVendors.length) {
      vendorId = existingVendors[0].id;

      console.log(
        `Test vendor already exists. Vendor ID: ${vendorId}`
      );
    } else {
      const passwordHash = await hashPassword(password);

      const [vendorResult] = await connection.execute(
        `
          INSERT INTO vendors (
            vendor_name,
            owner_name,
            mobile,
            alternate_mobile,
            email,
            password_hash,
            cnic,
            ntn,
            address,
            city_id,
            commission_percentage,
            minimum_wallet_balance,
            status,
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
            'active',
            NOW(),
            NOW(),
            NOW()
          )
        `,
        [
          "Wapsi Car Test Vendor",
          "Test Vendor Owner",
          mobile,
          "03003334444",
          email,
          passwordHash,
          cnic,
          "1234567-8",
          "Gulshan-e-Iqbal, Karachi",
          cityId,
          10,
          1000
        ]
      );

      vendorId = vendorResult.insertId;

      console.log(
        `Test vendor created successfully. Vendor ID: ${vendorId}`
      );
    }

    /*
    |--------------------------------------------------------------------------
    | Create Vendor Wallet
    |--------------------------------------------------------------------------
    */

    await connection.execute(
      `
        INSERT INTO vendor_wallets (
          vendor_id,
          balance,
          total_credit,
          total_debit,
          status,
          created_at,
          updated_at
        )
        VALUES (?, 50000, 50000, 0, 'active', NOW(), NOW())
        ON DUPLICATE KEY UPDATE
          status = 'active',
          updated_at = NOW()
      `,
      [vendorId]
    );

    /*
    |--------------------------------------------------------------------------
    | Assign All Active Services
    |--------------------------------------------------------------------------
    */

    await connection.execute(
      `
        INSERT IGNORE INTO vendor_services (
          vendor_id,
          service_id,
          status,
          created_at,
          updated_at
        )
        SELECT
          ?,
          id,
          'active',
          NOW(),
          NOW()
        FROM services
        WHERE status = 'active'
      `,
      [vendorId]
    );

    /*
    |--------------------------------------------------------------------------
    | Assign Karachi as Service City
    |--------------------------------------------------------------------------
    */

    await connection.execute(
      `
        INSERT INTO vendor_service_cities (
          vendor_id,
          city_id,
          status,
          created_at,
          updated_at
        )
        VALUES (?, ?, 'active', NOW(), NOW())
        ON DUPLICATE KEY UPDATE
          status = 'active',
          updated_at = NOW()
      `,
      [vendorId, cityId]
    );

    /*
    |--------------------------------------------------------------------------
    | Assign All Active Vehicle Types
    |--------------------------------------------------------------------------
    */

    await connection.execute(
      `
        INSERT IGNORE INTO vendor_vehicle_types (
          vendor_id,
          vehicle_type_id,
          status,
          created_at,
          updated_at
        )
        SELECT
          ?,
          id,
          'active',
          NOW(),
          NOW()
        FROM vehicle_types
        WHERE status = 'active'
      `,
      [vendorId]
    );

    console.log("--------------------------------------");
    console.log("Vendor seed completed");
    console.log(`Email: ${email}`);
    console.log(`Mobile: ${mobile}`);
    console.log("Wallet balance: Rs. 50,000");
    console.log("--------------------------------------");

    return vendorId;
  });
};

module.exports = seedVendor;
