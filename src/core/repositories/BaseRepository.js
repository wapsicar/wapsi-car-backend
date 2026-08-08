const database = require("../../config/database");
const {
  normalizePagination
} = require("../../utils/pagination");

class BaseRepository {
  constructor(connection = null) {
    this.connection = connection;
  }

  /*
  |--------------------------------------------------------------------------
  | Database Executor
  |--------------------------------------------------------------------------
  */

  executor() {
    return (
      this.connection ||
      database.getPool()
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Execute
  |--------------------------------------------------------------------------
  */

  async execute(
    sql,
    params = []
  ) {
    return this.executor().execute(
      sql,
      params
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Query Many
  |--------------------------------------------------------------------------
  */

  async queryMany(
    sql,
    params = []
  ) {
    const [rows] =
      await this.execute(
        sql,
        params
      );

    return rows;
  }

  /*
  |--------------------------------------------------------------------------
  | Query One
  |--------------------------------------------------------------------------
  */

  async queryOne(
    sql,
    params = []
  ) {
    const [rows] =
      await this.execute(
        sql,
        params
      );

    return rows[0] || null;
  }

  /*
  |--------------------------------------------------------------------------
  | Insert
  |--------------------------------------------------------------------------
  */

  async insert(
    sql,
    params = []
  ) {
    const [result] =
      await this.execute(
        sql,
        params
      );

    return result.insertId;
  }

  /*
  |--------------------------------------------------------------------------
  | Update
  |--------------------------------------------------------------------------
  */

  async update(
    sql,
    params = []
  ) {
    const [result] =
      await this.execute(
        sql,
        params
      );

    return result;
  }

  /*
  |--------------------------------------------------------------------------
  | Delete
  |--------------------------------------------------------------------------
  */

  async remove(
    sql,
    params = []
  ) {
    const [result] =
      await this.execute(
        sql,
        params
      );

    return result;
  }

  /*
  |--------------------------------------------------------------------------
  | Exists
  |--------------------------------------------------------------------------
  */

  async exists(
    sql,
    params = []
  ) {
    const row =
      await this.queryOne(
        sql,
        params
      );

    return !!row;
  }

  /*
  |--------------------------------------------------------------------------
  | Count
  |--------------------------------------------------------------------------
  */

  async count(
    sql,
    params = []
  ) {
    const row =
      await this.queryOne(
        sql,
        params
      );

    return Number(
      row?.total || 0
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Pagination
  |--------------------------------------------------------------------------
  */

  paginate({
    page = 1,
    limit = 20,
    maxLimit = 100
  } = {}) {
    return normalizePagination(
      { page, limit },
      { maxLimit }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | IN Clause
  |--------------------------------------------------------------------------
  */

  buildIn(values = []) {
    if (!values.length) {
      return {
        clause: "(NULL)",
        values: []
      };
    }

    return {
      clause: `(${values
        .map(() => "?")
        .join(",")})`,
      values
    };
  }

  /*
  |--------------------------------------------------------------------------
  | ORDER BY Protection
  |--------------------------------------------------------------------------
  */

  buildOrderBy(
    field,
    allowedFields = [],
    direction = "ASC"
  ) {
    if (
      !Array.isArray(allowedFields) ||
      allowedFields.length === 0 ||
      allowedFields.some(
        (allowedField) =>
          typeof allowedField !== "string" ||
          !/^[A-Za-z_][A-Za-z0-9_.]*$/.test(allowedField)
      )
    ) {
      throw new TypeError(
        "At least one safe ORDER BY field is required"
      );
    }

    if (
      !allowedFields.includes(
        field
      )
    ) {
      field =
        allowedFields[0];
    }

    direction =
      String(direction)
        .toUpperCase() ===
      "DESC"
        ? "DESC"
        : "ASC";

    return `${field} ${direction}`;
  }

  /*
  |--------------------------------------------------------------------------
  | Transaction
  |--------------------------------------------------------------------------
  */

  static async transaction(
    callback
  ) {
    return database.transaction(
      callback
    );
  }
}

module.exports =
  BaseRepository;
