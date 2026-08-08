"use strict";
const repository = require("../repositories/deviceToken.repository"); const firebase = require("../../../services/firebase.service");
const register = (accountType, accountId, data) => repository.upsert({ accountType, accountId, token: firebase.normalizeToken(data.token), platform: data.platform, deviceId: data.deviceId });
const remove = (accountType, accountId, token) => repository.deactivate(accountType, accountId, firebase.normalizeToken(token));
const getActiveTokens = (accountType, accountId) => repository.findActive(accountType, accountId);
module.exports = { register, remove, getActiveTokens };
