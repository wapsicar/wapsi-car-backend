"use strict";
const walletService = require("./wallet.service"); const transactionService = require("./walletTransaction.service");
const getWallet = (vendorId) => walletService.getVendorWallet(vendorId); const getSummary = (vendorId) => walletService.getVendorWalletSummary(vendorId);
module.exports = { getWallet, getSummary, listTransactions: transactionService.listVendorTransactions, getTransaction: transactionService.getVendorTransaction };
