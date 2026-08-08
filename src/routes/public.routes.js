"use strict";

const express = require("express");
const publicCityRoutes = require("../modules/cities/routes/publicCity.routes");
const publicVehicleTypeRoutes = require("../modules/vehicle-types/routes/publicVehicleType.routes");
const publicServiceRoutes = require("../modules/service-catalog/routes/publicService.routes");

const router = express.Router();

router.use("/cities", publicCityRoutes);
router.use("/vehicle-types", publicVehicleTypeRoutes);
router.use("/services", publicServiceRoutes);

module.exports = router;
