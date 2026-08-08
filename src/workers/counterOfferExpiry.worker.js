"use strict";
const { createWorker } = require("../queues/connection"); const { COUNTER_OFFER_EXPIRY_QUEUE, COUNTER_OFFER_EXPIRY_JOB } = require("../queues/counterOfferExpiry.queue");
const expiryJob = require("../jobs/expireCounterOffers.job");
const processCounterOfferExpiry = async (job) => { if (job.name !== COUNTER_OFFER_EXPIRY_JOB) throw new Error(`Unsupported counter-offer expiry job: ${job.name}`); return expiryJob.run({ counterOfferId: job.data.counter_offer_id }); };
const createCounterOfferExpiryWorker = () => createWorker(COUNTER_OFFER_EXPIRY_QUEUE, processCounterOfferExpiry, { concurrency: Number(process.env.COUNTER_OFFER_EXPIRY_CONCURRENCY || 5) });
module.exports = { processCounterOfferExpiry, createCounterOfferExpiryWorker };
