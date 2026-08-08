"use strict";

const router = require("express").Router();
const controller = require("../controllers/service.controller");
const { authenticate, requireAccountType } = require("../../../middlewares/authentication.middleware");
const permissions = require("../../../middlewares/permission.middleware");
const { validate } = require("../../../middlewares/validate.middleware");
const schema = require("../validations/service.validation");
router.use(authenticate, requireAccountType("admin"));
router.get("/", permissions.requireViewPermission("services"), validate(schema.serviceListSchema), controller.listAdmin);
router.get("/:serviceId", permissions.requireViewPermission("services"), validate(schema.serviceParamsSchema), controller.getAdmin);
router.post("/", permissions.requireCreatePermission("services"), validate(schema.createServiceSchema), controller.create);
router.patch("/:serviceId", permissions.requireEditPermission("services"), validate(schema.updateServiceSchema), controller.update);
router.delete("/:serviceId", permissions.requireDeletePermission("services"), validate(schema.serviceParamsSchema), controller.remove);
module.exports = router;
