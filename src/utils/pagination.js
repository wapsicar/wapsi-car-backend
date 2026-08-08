"use strict";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const toPositiveInteger = (value, fallback) => {
  const parsed = Number(value);

  return Number.isSafeInteger(parsed) && parsed > 0
    ? parsed
    : fallback;
};

const normalizePagination = (
  { page = DEFAULT_PAGE, limit = DEFAULT_LIMIT } = {},
  { defaultLimit = DEFAULT_LIMIT, maxLimit = MAX_LIMIT } = {}
) => {
  const safeDefaultLimit = Math.min(
    toPositiveInteger(defaultLimit, DEFAULT_LIMIT),
    toPositiveInteger(maxLimit, MAX_LIMIT)
  );
  const safeMaxLimit = toPositiveInteger(maxLimit, MAX_LIMIT);
  const normalizedPage = toPositiveInteger(page, DEFAULT_PAGE);
  const normalizedLimit = Math.min(
    toPositiveInteger(limit, safeDefaultLimit),
    safeMaxLimit
  );

  return {
    page: normalizedPage,
    limit: normalizedLimit,
    offset: (normalizedPage - 1) * normalizedLimit
  };
};

const buildPaginationMeta = ({ page, limit, total }) => {
  const normalized = normalizePagination({ page, limit });
  const normalizedTotal = Number.isSafeInteger(Number(total)) && Number(total) > 0
    ? Number(total)
    : 0;

  return {
    page: normalized.page,
    limit: normalized.limit,
    total: normalizedTotal,
    totalPages: normalizedTotal === 0
      ? 0
      : Math.ceil(normalizedTotal / normalized.limit)
  };
};

module.exports = {
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  normalizePagination,
  buildPaginationMeta
};
