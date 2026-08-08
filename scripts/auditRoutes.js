"use strict";
const fs = require("fs");
const path = require("path");

const sourceRoot = path.resolve(__dirname, "../src");
const compatibilityRoutes = new Set([
  "modules/booking-offers/routes/userCounterOffer.routes.js",
  "modules/booking-offers/routes/vendorCounterOffer.routes.js",
  "modules/bookings/routes/adminBooking.routes.js",
  "modules/bookings/routes/vendorBooking.routes.js",
  "modules/vendor-wallets/routes/adminWallet.routes.js",
  "modules/vendor-wallets/routes/user.routes.js"
]);
const files = [];
const walk = (directory) => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(target);
    else if (entry.name.endsWith(".js")) files.push(target);
  }
};
walk(sourceRoot);

const references = new Set();
for (const file of files) {
  const source = fs.readFileSync(file, "utf8");
  for (const match of source.matchAll(/require\s*\(\s*["']([^"']+)["']\s*\)/g)) {
    if (!match[1].startsWith(".")) continue;
    let target = path.resolve(path.dirname(file), match[1]);
    if (!fs.existsSync(target) && fs.existsSync(`${target}.js`)) target += ".js";
    references.add(path.normalize(target));
  }
}

const unreferenced = files
  .filter((file) => file.endsWith(".routes.js") && !references.has(path.normalize(file)))
  .map((file) => path.relative(sourceRoot, file).split(path.sep).join("/"))
  .filter((file) => !compatibilityRoutes.has(file));
if (unreferenced.length) {
  console.error(`Unreferenced route modules:\n${unreferenced.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log(`Verified all active route modules are reachable (${compatibilityRoutes.size} documented compatibility aliases excluded)`);
}
