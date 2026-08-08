"use strict";

const router = require("express").Router();
const controller = require("../controllers/vehicleType.controller");
const { validate } = require("../../../middlewares/validate.middleware");
const { vehicleTypeParamsSchema } = require("../validations/vehicleType.validation");

router.get("/", controller.listPublic);
router.get("/:vehicleTypeId", validate(vehicleTypeParamsSchema), controller.getPublic);

module.exports = router;
