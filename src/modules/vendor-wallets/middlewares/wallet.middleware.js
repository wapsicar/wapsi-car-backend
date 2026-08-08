"use strict";
const repository = require("../repositories/vendorWallet.repository"); const asyncHandler = require("../../../utils/asyncHandler"); const AppError = require("../../../utils/AppError");
const requireActiveWallet = asyncHandler(async (req, res, next) => { const vendorId = req.auth?.userType === "vendor" ? req.auth.id : req.body?.vendor_id || req.params?.vendorId;
  if (!vendorId) throw new AppError("Vendor ID is required", 422, "VENDOR_ID_REQUIRED"); const wallet = await repository.findByVendorId(vendorId);
  if (!wallet) throw new AppError("Vendor wallet not found", 404, "WALLET_NOT_FOUND"); if (wallet.status !== "active") throw new AppError("Vendor wallet is not active", 409, "WALLET_NOT_ACTIVE"); req.wallet = wallet; return next(); });
module.exports = { requireActiveWallet };
