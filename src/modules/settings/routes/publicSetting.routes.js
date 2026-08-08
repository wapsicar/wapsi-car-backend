"use strict"; const router = require("express").Router(); const controller = require("../controllers/publicSetting.controller"); router.get("/", controller.list); module.exports = router;
