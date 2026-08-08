"use strict";

const express = require("express");
const controller = require("../controllers/city.controller");
const { validate } = require("../../../middlewares/validate.middleware");
const { cityParamsSchema } = require("../validations/city.validation");

const router = express.Router();

router.get("/", controller.listPublic);
router.get("/:cityId", validate(cityParamsSchema), controller.getPublic);

module.exports = router;
