"use strict";
const { cleanupExpiredTokens } = require("../services/refreshToken.service");
const run = () => cleanupExpiredTokens();
module.exports = { run };
