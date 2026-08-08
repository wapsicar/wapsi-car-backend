"use strict";
const fs = require("fs/promises");
const path = require("path");
const mysql = require("mysql2/promise");
const environment = require("../src/config/environment");

const verifySchema = async () => {
  const databaseName = `wapsicar_schema_verify_${process.pid}_${Date.now()}`;
  if (!/^wapsicar_schema_verify_\d+_\d+$/.test(databaseName)) throw new Error("Unsafe verification database name");
  const connection = await mysql.createConnection({
    host: environment.database.host,
    port: environment.database.port,
    user: environment.database.user,
    password: environment.database.password,
    charset: "utf8mb4",
    multipleStatements: true
  });
  try {
    const schema = await fs.readFile(path.join(__dirname, "schema.sql"), "utf8");
    await connection.query(`CREATE DATABASE \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await connection.query(`USE \`${databaseName}\``);
    await connection.query(schema);
    const [rows] = await connection.query("SELECT COUNT(*) AS table_count FROM information_schema.tables WHERE table_schema = ? AND table_type = 'BASE TABLE'", [databaseName]);
    if (rows[0].table_count !== 36) throw new Error(`Expected 36 tables, found ${rows[0].table_count}`);
    return rows[0].table_count;
  } finally {
    await connection.query(`DROP DATABASE IF EXISTS \`${databaseName}\``);
    await connection.end();
  }
};

if (require.main === module) verifySchema().then((count) => console.log(`Schema verified with ${count} tables`));
module.exports = verifySchema;
