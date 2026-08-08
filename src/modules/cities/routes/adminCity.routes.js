"use strict";

const express = require("express");
const controller = require("../controllers/city.controller");
const {
  authenticate,
  requireAccountType
} = require("../../../middlewares/authentication.middleware");
const {
  requireViewPermission,
  requireCreatePermission,
  requireEditPermission,
  requireDeletePermission
} = require("../../../middlewares/permission.middleware");
const { validate } = require("../../../middlewares/validate.middleware");
const {
  cityParamsSchema,
  cityListSchema,
  createCitySchema,
  updateCitySchema
} = require("../validations/city.validation");

const router = express.Router();

router.use(authenticate, requireAccountType("admin"));
router.get("/", requireViewPermission("cities"), validate(cityListSchema), controller.listAdmin);
router.get("/:cityId", requireViewPermission("cities"), validate(cityParamsSchema), controller.getAdmin);
router.post("/", requireCreatePermission("cities"), validate(createCitySchema), controller.create);
router.patch("/:cityId", requireEditPermission("cities"), validate(updateCitySchema), controller.update);
router.delete("/:cityId", requireDeletePermission("cities"), validate(cityParamsSchema), controller.remove);

module.exports = router;
