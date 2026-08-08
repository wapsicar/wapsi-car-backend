"use strict";
const database = require("../../src/config/database");

const cities = [
  ["Karachi", "Sindh"], ["Hyderabad", "Sindh"], ["Sukkur", "Sindh"],
  ["Lahore", "Punjab"], ["Rawalpindi", "Punjab"], ["Faisalabad", "Punjab"], ["Multan", "Punjab"], ["Gujranwala", "Punjab"],
  ["Islamabad", "Islamabad Capital Territory"], ["Peshawar", "Khyber Pakhtunkhwa"], ["Quetta", "Balochistan"]
];

const seedCities = async () => {
  for (const [name, province] of cities) {
    await database.getPool().execute(
      "INSERT INTO cities (city_name, province_name, status) VALUES (?, ?, 'active') ON DUPLICATE KEY UPDATE status = 'active', updated_at = NOW()",
      [name, province]
    );
  }
  console.log(`Seeded ${cities.length} cities`);
};
module.exports = seedCities;
