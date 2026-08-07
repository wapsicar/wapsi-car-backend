const seedAdmin = require("./admin.seeder");
const seedVendor = require("./vendor.seeder");
const seedDriver = require("./driver.seeder");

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

    await seedAdmin();
    await seedVendor();
    await seedDriver();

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