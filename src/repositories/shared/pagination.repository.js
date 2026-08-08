"use strict";

const database = require("../../config/database");
const {
  normalizePagination,
  buildPaginationMeta
} = require("../../utils/pagination");

const normalizeSelectSql = (value, fieldName) => {
  if (typeof value !== "string") {
    throw new TypeError(`${fieldName} must be a SQL string`);
  }

  const sql = value.trim().replace(/;\s*$/, "");

  if (!/^(SELECT|WITH)\b/i.test(sql) || /;|--|\/\*/.test(sql)) {
    throw new TypeError(`${fieldName} must contain one SELECT statement`);
  }

  return sql;
};

const paginateQuery = async ({
  dataSql,
  countSql,
  params = [],
  page = 1,
  limit = 20,
  maxLimit = 100,
  executor = database.getPool()
}) => {
  if (!Array.isArray(params)) {
    throw new TypeError("Pagination query parameters must be an array");
  }

  if (!executor || typeof executor.execute !== "function") {
    throw new TypeError("Pagination executor must provide execute()");
  }

  const normalizedDataSql = normalizeSelectSql(dataSql, "Data query");
  const normalizedCountSql = normalizeSelectSql(countSql, "Count query");
  const pagination = normalizePagination(
    { page, limit },
    { maxLimit }
  );

  const [[rows], [countRows]] = await Promise.all([
    executor.execute(
      `${normalizedDataSql} LIMIT ? OFFSET ?`,
      [...params, pagination.limit, pagination.offset]
    ),
    executor.execute(normalizedCountSql, params)
  ]);
  const total = Number(countRows?.[0]?.total || 0);

  if (!Number.isSafeInteger(total) || total < 0) {
    throw new TypeError("Count query must return a non-negative integer as total");
  }

  return {
    data: Array.isArray(rows) ? rows : [],
    pagination: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total
    })
  };
};

module.exports = {
  normalizeSelectSql,
  paginateQuery
};
