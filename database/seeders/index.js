const seedAdmin = require("./admin.seeder");
const seedVendor = require("./vendor.seeder");
const seedDriver = require("./driver.seeder");
const seedUser = require("./user.seeder");
const seedCities = require("./cities.seeder");
const seedServices = require("./services.seeder");
const seedVehicleTypes = require("./vehicleTypes.seeder");
const seedPermissions = require("./permissions.seeder");
const seedRoles = require("./roles.seeder");

const {
  testConnection,
  closePool
} = require("../../src/config/database");

const runSeeders = async () => {
  try {
    await testConnection();

    console.log("");
    console.log("Starting Wapsi Car seeders...");
    console.log("");

    await seedCities();
    await seedServices();
    await seedVehicleTypes();
    await seedPermissions();
    await seedRoles();

    if (process.env.SEED_DEMO_ACCOUNTS === "true") {
      if (process.env.NODE_ENV === "production") throw new Error("Demo accounts cannot be seeded in production");
      await seedAdmin();
      await seedUser();
      await seedVendor();
      await seedDriver();
    } else {
      console.log("Skipped demo accounts; set SEED_DEMO_ACCOUNTS=true outside production to create them");
    }

    console.log("");
    console.log(
      "All seeders completed successfully"
    );
    console.log("");
  } catch (error) {
    console.error("");
    console.error("Seeder failed:");
    console.error(error);
    console.error("");

    process.exitCode = 1;
  } finally {
    await closePool();
  }
};

runSeeders();
