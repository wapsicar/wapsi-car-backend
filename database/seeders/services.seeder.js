"use strict";
const database = require("../../src/config/database");

const services = [
  ["hourly_rental", "Hourly Rental", "Book a vehicle by the hour."],
  ["airport_pick_drop", "Airport Pick and Drop", "Airport pickup and drop-off service."],
  ["city_to_city", "City to City", "Intercity vehicle booking service."]
];
const seedServices = async () => {
  for (const service of services) {
    await database.getPool().execute(
      "INSERT INTO services (service_key, service_name, description, status) VALUES (?, ?, ?, 'active') ON DUPLICATE KEY UPDATE service_name = VALUES(service_name), description = VALUES(description), status = 'active', updated_at = NOW()",
      service
    );
  }
  console.log(`Seeded ${services.length} services`);
};
module.exports = seedServices;
