"use strict";const repository=require("../repositories/vendorDashboard.repository");const getDashboard=(vendorId,filters)=>repository.getDashboard(vendorId,filters);module.exports={getDashboard};
