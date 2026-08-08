"use strict";

const router = require("express").Router();
const controller = require("../controllers/vehicleType.controller");
const { authenticate, requireAccountType } = require("../../../middlewares/authentication.middleware");
const { requireViewPermission, requireCreatePermission, requireEditPermission, requireDeletePermission } = require("../../../middlewares/permission.middleware");
const { validate } = require("../../../middlewares/validate.middleware");
const validation = require("../validations/vehicleType.validation");

router.use(authenticate, requireAccountType("admin"));
router.get("/", requireViewPermission("vehicle_types"), validate(validation.vehicleTypeListSchema), controller.listAdmin);
router.get("/:vehicleTypeId", requireViewPermission("vehicle_types"), validate(validation.vehicleTypeParamsSchema), controller.getAdmin);
router.post("/", requireCreatePermission("vehicle_types"), validate(validation.createVehicleTypeSchema), controller.create);
router.patch("/:vehicleTypeId", requireEditPermission("vehicle_types"), validate(validation.updateVehicleTypeSchema), controller.update);
router.delete("/:vehicleTypeId", requireDeletePermission("vehicle_types"), validate(validation.vehicleTypeParamsSchema), controller.remove);

module.exports = router;
