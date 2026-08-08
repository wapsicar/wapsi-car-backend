"use strict";
const schemas = require("../../bookings/validations/vendorAcceptance.validation");
module.exports = {
  createCounterOfferSchema: schemas.createCounterOfferSchema,
  acceptCounterOfferSchema: schemas.acceptCounterOfferSchema,
  rejectCounterOfferSchema: schemas.rejectCounterOfferSchema
};
