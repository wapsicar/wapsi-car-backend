"use strict";
const router = require("express").Router();
const controller = require("../controllers/airport.controller");
const { validate } = require("../../../middlewares/validate.middleware");
const { airportParamsSchema } = require("../validations/airport.validation");
router.get("/", controller.listPublic);
router.get("/:airportId", validate(airportParamsSchema), controller.getPublic);
module.exports = router;
