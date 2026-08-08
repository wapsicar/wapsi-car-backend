"use strict";
const { cleanupExpiredOtps } = require("../modules/auth/services/otp.service");
const run = ({ retentionDays = Number(process.env.OTP_RETENTION_DAYS || 30) } = {}) => cleanupExpiredOtps({ retentionDays });
module.exports = { run };
