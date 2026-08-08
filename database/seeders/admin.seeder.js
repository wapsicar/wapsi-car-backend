const database = require("../../src/config/database");
const {
  hashPassword
} = require("../../src/services/password.service");
const { getDemoPassword } = require("./demoCredential");

const seedAdmin = async () => {
  const email = "admin@wapsicar.com";
  const mobile = "03001234567";
  const password = getDemoPassword("SEED_ADMIN_PASSWORD", "Admin@12345");

  const [roles] = await database
    .getPool()
    .execute(
      `
        SELECT id
        FROM roles
        WHERE role_name = 'super_admin'
          AND status = 'active'
        LIMIT 1
      `
    );

  if (!roles.length) {
    throw new Error("Super admin role not found");
  }

  const roleId = roles[0].id;

  const [existingAdmins] = await database
    .getPool()
    .execute(
      `
        SELECT id
        FROM admins
        WHERE email = ?
           OR mobile = ?
        LIMIT 1
      `,
      [email, mobile]
    );

  if (existingAdmins.length) {
    console.log("Super admin already exists");
    return;
  }

  const passwordHash = await hashPassword(password);

  await database.getPool().execute(
    `
      INSERT INTO admins (
        name,
        email,
        mobile,
        password_hash,
        role_id,
        status,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, 'active', NOW(), NOW())
    `,
    [
      "Wapsi Car Super Admin",
      email,
      mobile,
      passwordHash,
      roleId
    ]
  );

  console.log("Super admin created successfully");
  console.log(`Email: ${email}`);
  console.log(`Mobile: ${mobile}`);
};

module.exports = seedAdmin;
