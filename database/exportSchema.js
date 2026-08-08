"use strict";
const fs = require("fs/promises");
const path = require("path");
const database = require("../src/config/database");

const exportSchema = async () => {
  const [tables] = await database.getPool().query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
  const names = tables.map((row) => Object.values(row)[0]).sort();
  const definitions = [];
  for (const name of names) {
    const [rows] = await database.getPool().query("SHOW CREATE TABLE ??", [name]);
    const ddl = Object.values(rows[0])[1].replace(/ AUTO_INCREMENT=\d+/g, "");
    definitions.push(`DROP TABLE IF EXISTS \`${name}\`;\n${ddl};`);
  }
  const sql = `${["-- Generated from the authoritative Wapsi Car database. Do not edit manually.", "SET NAMES utf8mb4;", "SET FOREIGN_KEY_CHECKS = 0;", ...definitions, "SET FOREIGN_KEY_CHECKS = 1;"].join("\n\n")}\n`;
  const root = __dirname;
  await Promise.all([fs.writeFile(path.join(root, "schema.sql"), sql, "utf8"), fs.writeFile(path.join(root, "migrations", "001_initial_schema.sql"), sql, "utf8")]);
  return names.length;
};

if (require.main === module) exportSchema().then((count) => console.log(`Exported ${count} tables`)).finally(() => database.closePool());
module.exports = exportSchema;
