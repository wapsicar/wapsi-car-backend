"use strict";

const {
  normalizePagination,
  buildPaginationMeta
} = require("../utils/pagination");

const paginate = (input, options) => normalizePagination(input, options);

const createPaginationResult = ({ data, page, limit, total }) => ({
  data: Array.isArray(data) ? data : [],
  pagination: buildPaginationMeta({ page, limit, total })
});

module.exports = {
  paginate,
  createPaginationResult
};
