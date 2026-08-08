"use strict";
const firebase = require("../../../services/firebase.service"); const tokens = require("../repositories/deviceToken.repository");
const INVALID_CODES = new Set(["messaging/registration-token-not-registered", "messaging/invalid-registration-token", "messaging/invalid-argument"]);
const send = async ({ recipientType, recipientId, title, body, data = {}, imageUrl }) => { const active = await tokens.findActive(recipientType, recipientId); if (!active.length) return { successCount: 0, failureCount: 0, skipped: true };
  const result = await firebase.sendToTokens({ tokens: active, title, body, data, imageUrl }); const invalid = result.responses.map((response, index) => !response.success && INVALID_CODES.has(response.error?.code) ? active[index] : null).filter(Boolean);
  if (invalid.length) await tokens.deactivateTokens(invalid); return { ...result, invalidTokenCount: invalid.length }; };
module.exports = { INVALID_CODES, send };
