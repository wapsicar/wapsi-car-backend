const database = require("../../src/config/database");

const {
  hashPassword
} = require("../../src/services/password.service");

/*
|--------------------------------------------------------------------------
| Seed Test User
|--------------------------------------------------------------------------
*/

const seedUser = async () => {
  const fullName = "Wapsi Car Test User";
  const mobile = "03009876543";
  const email = "user@wapsicar.com";
  const password = "User@12345";

  const [existingUsers] = await database
    .getPool()
    .execute(
      `
        SELECT id
        FROM users
        WHERE mobile = ?
           OR email = ?
        LIMIT 1
      `,
      [mobile, email]
    );

  if (existingUsers.length) {
    console.log("Test user already exists");
    return;
  }

  const passwordHash = await hashPassword(
    password
  );

  await database.getPool().execute(
    `
      INSERT INTO users (
        full_name,
        mobile,
        email,
        password_hash,
        profile_image_url,
        mobile_verified_at,
        status,
        created_at,
        updated_at
      )
      VALUES (
        ?,
        ?,
        ?,
        ?,
        NULL,
        NOW(),
        'active',
        NOW(),
        NOW()
      )
    `,
    [
      fullName,
      mobile,
      email,
      passwordHash
    ]
  );

  console.log("Test user created successfully");
  console.log(`Name: ${fullName}`);
  console.log(`Email: ${email}`);
  console.log(`Mobile: ${mobile}`);
  console.log(`Password: ${password}`);
};

module.exports = seedUser;