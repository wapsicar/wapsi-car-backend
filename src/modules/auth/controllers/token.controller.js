"use strict";
module.exports = Object.freeze({
  admin: require("./adminAuth.controller"),
  driver: require("./driverAuth.controller"),
  user: require("./userAuth.controller"),
  vendor: require("./vendorAuth.controller")
});
