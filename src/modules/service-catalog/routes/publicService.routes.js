"use strict";

const router = require("express").Router();
const controller = require("../controllers/service.controller");
const { validate } = require("../../../middlewares/validate.middleware");
const { serviceParamsSchema } = require("../validations/service.validation");
router.get("/", controller.listPublic);
router.get("/:serviceId", validate(serviceParamsSchema), controller.getPublic);
module.exports = router;
