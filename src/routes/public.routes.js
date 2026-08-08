"use strict";

const express = require("express");
const publicCityRoutes = require("../modules/cities/routes/publicCity.routes");

const router = express.Router();

router.use("/cities", publicCityRoutes);

module.exports = router;
