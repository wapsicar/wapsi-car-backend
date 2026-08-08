"use strict";

const express = require("express");
const publicCityRoutes = require("../modules/cities/routes/publicCity.routes");
const publicVehicleTypeRoutes = require("../modules/vehicle-types/routes/publicVehicleType.routes");
const publicServiceRoutes = require("../modules/service-catalog/routes/publicService.routes");
const publicAirportRoutes = require("../modules/airports/routes/publicAirport.routes");
const publicSettingRoutes = require("../modules/settings/routes/publicSetting.routes");

const router = express.Router();

router.use("/cities", publicCityRoutes);
router.use("/vehicle-types", publicVehicleTypeRoutes);
router.use("/services", publicServiceRoutes);
router.use("/airports", publicAirportRoutes);
router.use("/settings", publicSettingRoutes);

module.exports = router;
