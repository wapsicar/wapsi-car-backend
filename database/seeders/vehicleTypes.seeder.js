"use strict";
const database = require("../../src/config/database");

const vehicleTypes = [
  ["Hatchback", "Compact and economical city vehicle.", 4, 10],
  ["Sedan", "Comfortable passenger sedan.", 4, 20],
  ["SUV", "Spacious sport utility vehicle.", 7, 30],
  ["Van", "Passenger van for larger groups.", 12, 40]
];
const seedVehicleTypes = async () => {
  for (const type of vehicleTypes) {
    await database.getPool().execute(
      "INSERT INTO vehicle_types (vehicle_name, description, seating_capacity, sort_order, status) VALUES (?, ?, ?, ?, 'active') ON DUPLICATE KEY UPDATE description = VALUES(description), seating_capacity = VALUES(seating_capacity), sort_order = VALUES(sort_order), status = 'active', updated_at = NOW()",
      type
    );
  }
  console.log(`Seeded ${vehicleTypes.length} vehicle types`);
};
module.exports = seedVehicleTypes;
