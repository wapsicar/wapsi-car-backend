"use strict";
const { userResetPasswordSchema } = require("./userAuth.validation");
module.exports = { passwordResetSchema: userResetPasswordSchema, userResetPasswordSchema };
