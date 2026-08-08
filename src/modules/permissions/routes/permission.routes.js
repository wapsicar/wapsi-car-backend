"use strict";
const router = require("express").Router();
const controller = require("../controllers/permission.controller");
const { authenticate, requireAccountType } = require("../../../middlewares/authentication.middleware");
const { requireViewPermission } = require("../../../middlewares/permission.middleware");
router.use(authenticate, requireAccountType("admin"));
router.get("/", requireViewPermission("permissions"), controller.list);
module.exports = router;
