"use strict";const repository=require("../repositories/adminDashboard.repository");const getDashboard=filters=>repository.getDashboard(filters);module.exports={getDashboard};
