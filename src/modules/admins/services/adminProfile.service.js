"use strict";
const adminService = require("./admin.service");

const getProfile = (adminId) => adminService.getAdmin(adminId);
const updateProfile = (adminId, changes, role) => adminService.updateAdmin(adminId, changes, { id: adminId, role });
module.exports = { getProfile, updateProfile };
