"use strict";

const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");

dayjs.extend(utc);

const MYSQL_DATETIME_FORMAT = "YYYY-MM-DD HH:mm:ss";

const toDate = (value = new Date()) => {
  const parsed = dayjs(value);

  return parsed.isValid() ? parsed.toDate() : null;
};

const toIsoString = (value = new Date()) => {
  const parsed = dayjs(value);

  return parsed.isValid() ? parsed.toISOString() : null;
};

const toMysqlDateTime = (value = new Date()) => {
  const parsed = dayjs(value);

  return parsed.isValid() ? parsed.utc().format(MYSQL_DATETIME_FORMAT) : null;
};

const addSeconds = (value, seconds) => {
  const parsed = dayjs(value);
  const amount = Number(seconds);

  if (!parsed.isValid() || !Number.isFinite(amount)) {
    return null;
  }

  return parsed.add(amount, "second").toDate();
};

const isExpired = (value, now = new Date()) => {
  const target = dayjs(value);
  const reference = dayjs(now);

  return target.isValid() && reference.isValid()
    ? !target.isAfter(reference)
    : true;
};

module.exports = {
  MYSQL_DATETIME_FORMAT,
  toDate,
  toIsoString,
  toMysqlDateTime,
  addSeconds,
  isExpired
};
