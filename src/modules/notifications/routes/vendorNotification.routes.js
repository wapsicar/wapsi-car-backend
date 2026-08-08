"use strict";
const router = require("express").Router(); const controller = require("../controllers/vendorNotification.controller"); const devices = require("../controllers/deviceToken.controller"); const { authenticate, requireAccountType } = require("../../../middlewares/authentication.middleware"); const { validate } = require("../../../middlewares/validate.middleware"); const schema = require("../validations/notification.validation");
router.use(authenticate, requireAccountType("vendor")); router.get("/", validate(schema.listSchema), controller.list); router.patch("/read-all", controller.readAll);
router.patch("/:notificationId/read", validate(schema.paramsSchema), controller.read); router.delete("/:notificationId", validate(schema.paramsSchema), controller.remove);
router.post("/devices", validate(schema.tokenSchema), devices.register); router.delete("/devices/token", validate(schema.removeTokenSchema), devices.remove); module.exports = router;
