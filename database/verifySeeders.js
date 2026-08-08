"use strict";
const fs = require("fs/promises");
const path = require("path");
const mysql = require("mysql2/promise");
const environment = require("../src/config/environment");

const verifySeeders = async () => {
  const databaseName = `wapsicar_seed_verify_${process.pid}_${Date.now()}`;
  if (!/^wapsicar_seed_verify_\d+_\d+$/.test(databaseName)) throw new Error("Unsafe verification database name");
  const server = await mysql.createConnection({
    host: environment.database.host, port: environment.database.port, user: environment.database.user,
    password: environment.database.password, charset: "utf8mb4", multipleStatements: true
  });
  let database;
  try {
    await server.query(`CREATE DATABASE \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await server.query(`USE \`${databaseName}\``);
    await server.query(await fs.readFile(path.join(__dirname, "schema.sql"), "utf8"));
    environment.database.name = databaseName;
    database = require("../src/config/database");
    const seeders = ["cities", "services", "vehicleTypes", "permissions", "roles"];
    for (const name of seeders) await require(`./seeders/${name}.seeder`)();
    for (const name of seeders) await require(`./seeders/${name}.seeder`)();
    const [counts] = await database.getPool().query(
      "SELECT (SELECT COUNT(*) FROM cities) cities, (SELECT COUNT(*) FROM services) services, (SELECT COUNT(*) FROM vehicle_types) vehicle_types, (SELECT COUNT(*) FROM permissions) permissions, (SELECT COUNT(*) FROM roles) roles"
    );
    if (Number(counts[0].cities) !== 11 || Number(counts[0].services) !== 3 || Number(counts[0].vehicle_types) !== 4 || Number(counts[0].permissions) !== 20 || Number(counts[0].roles) !== 1) {
      throw new Error(`Unexpected seed counts: ${JSON.stringify(counts[0])}`);
    }
    return counts[0];
  } finally {
    if (database) await database.closePool();
    await server.query(`DROP DATABASE IF EXISTS \`${databaseName}\``);
    await server.end();
  }
};

if (require.main === module) verifySeeders().then((counts) => console.log(`Seeders verified: ${JSON.stringify(counts)}`));
module.exports = verifySeeders;
