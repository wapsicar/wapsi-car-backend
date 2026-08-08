"use strict";
const service = require("../services/vendorWallet.service"); const ApiResponse = require("../../../utils/apiResponse"); const asyncHandler = require("../../../utils/asyncHandler");
const get = asyncHandler(async (req, res) => ApiResponse.success(res, { wallet: await service.getWallet(req.auth.id) }, "Wallet fetched successfully"));
const summary = asyncHandler(async (req, res) => ApiResponse.success(res, { summary: await service.getSummary(req.auth.id) }, "Wallet summary fetched successfully"));
const transactions = asyncHandler(async (req, res) => { const result = await service.listTransactions(req.auth.id, req.query); return ApiResponse.paginated(res, result.transactions, result.pagination, "Wallet transactions fetched successfully"); });
const transaction = asyncHandler(async (req, res) => ApiResponse.success(res, { transaction: await service.getTransaction(req.auth.id, req.params.transactionId) }, "Wallet transaction fetched successfully"));
module.exports = { get, summary, transactions, transaction };
