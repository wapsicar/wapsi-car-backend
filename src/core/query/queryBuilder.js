/*
|--------------------------------------------------------------------------
| Query Builder
|--------------------------------------------------------------------------
| Safe dynamic WHERE, search, sorting aur pagination clauses build karta hai.
|
| Important:
| - Column names user input se directly SQL mein nahi jayenge.
| - Values placeholders ke through bind hongi.
| - Allowed fields ko repository define karegi.
|--------------------------------------------------------------------------
*/

class QueryBuilder {
  constructor({
    tableAlias = null,
    allowedFields = [],
    allowedSortFields = [],
    defaultSortField = null,
    defaultSortDirection = "DESC"
  } = {}) {
    this.tableAlias = tableAlias;

    this.allowedFields = new Set(
      allowedFields
    );

    this.allowedSortFields =
      new Set(allowedSortFields);

    this.defaultSortField =
      defaultSortField;

    this.defaultSortDirection =
      this.normalizeDirection(
        defaultSortDirection
      );

    this.conditions = [];
    this.values = [];

    this.groupByFields = [];
    this.havingConditions = [];
    this.havingValues = [];

    this.orderByFields = [];

    this.limitValue = null;
    this.offsetValue = null;
  }

  /*
  |--------------------------------------------------------------------------
  | Normalize Direction
  |--------------------------------------------------------------------------
  */

  normalizeDirection(direction) {
    return (
      String(direction)
        .trim()
        .toUpperCase() === "ASC"
        ? "ASC"
        : "DESC"
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Resolve Field
  |--------------------------------------------------------------------------
  */

  resolveField(
    field,
    {
      useAlias = true,
      allowedFields = null
    } = {}
  ) {
    if (
      typeof field !== "string" ||
      !field.trim()
    ) {
      throw new Error(
        "Query field is required"
      );
    }

    const normalizedField =
      field.trim();

    const validationSet =
      allowedFields instanceof Set
        ? allowedFields
        : this.allowedFields;

    if (
      validationSet.size > 0 &&
      !validationSet.has(
        normalizedField
      )
    ) {
      throw new Error(
        `Query field is not allowed: ${normalizedField}`
      );
    }

    if (
      useAlias &&
      this.tableAlias &&
      !normalizedField.includes(".")
    ) {
      return `${this.tableAlias}.${normalizedField}`;
    }

    return normalizedField;
  }

  /*
  |--------------------------------------------------------------------------
  | Check Value
  |--------------------------------------------------------------------------
  */

  hasValue(value) {
    return !(
      value === undefined ||
      value === null ||
      value === ""
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Raw Condition
  |--------------------------------------------------------------------------
  | SQL developer-controlled hona chahiye. User input directly raw condition
  | mein pass nahi karna.
  |--------------------------------------------------------------------------
  */

  whereRaw(
    condition,
    values = []
  ) {
    if (
      typeof condition !== "string" ||
      !condition.trim()
    ) {
      return this;
    }

    this.conditions.push(
      condition.trim()
    );

    if (Array.isArray(values)) {
      this.values.push(...values);
    } else {
      this.values.push(values);
    }

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | Equal Condition
  |--------------------------------------------------------------------------
  */

  where(
    field,
    value,
    {
      operator = "=",
      skipEmpty = true,
      useAlias = true
    } = {}
  ) {
    if (
      skipEmpty &&
      !this.hasValue(value)
    ) {
      return this;
    }

    const allowedOperators =
      new Set([
        "=",
        "!=",
        "<>",
        ">",
        ">=",
        "<",
        "<="
      ]);

    const normalizedOperator =
      String(operator)
        .trim()
        .toUpperCase();

    if (
      !allowedOperators.has(
        normalizedOperator
      )
    ) {
      throw new Error(
        `Query operator is not allowed: ${operator}`
      );
    }

    const resolvedField =
      this.resolveField(
        field,
        {
          useAlias
        }
      );

    this.conditions.push(
      `${resolvedField} ${normalizedOperator} ?`
    );

    this.values.push(value);

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | Not Equal
  |--------------------------------------------------------------------------
  */

  whereNot(
    field,
    value,
    options = {}
  ) {
    return this.where(
      field,
      value,
      {
        ...options,
        operator: "!="
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Greater Than
  |--------------------------------------------------------------------------
  */

  whereGreaterThan(
    field,
    value,
    options = {}
  ) {
    return this.where(
      field,
      value,
      {
        ...options,
        operator: ">"
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Greater Than or Equal
  |--------------------------------------------------------------------------
  */

  whereGreaterThanOrEqual(
    field,
    value,
    options = {}
  ) {
    return this.where(
      field,
      value,
      {
        ...options,
        operator: ">="
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Less Than
  |--------------------------------------------------------------------------
  */

  whereLessThan(
    field,
    value,
    options = {}
  ) {
    return this.where(
      field,
      value,
      {
        ...options,
        operator: "<"
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Less Than or Equal
  |--------------------------------------------------------------------------
  */

  whereLessThanOrEqual(
    field,
    value,
    options = {}
  ) {
    return this.where(
      field,
      value,
      {
        ...options,
        operator: "<="
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | WHERE IN
  |--------------------------------------------------------------------------
  */

  whereIn(
    field,
    values,
    {
      useAlias = true,
      skipEmpty = true
    } = {}
  ) {
    if (!Array.isArray(values)) {
      return this;
    }

    const normalizedValues =
      values.filter(
        (value) =>
          value !== undefined &&
          value !== null &&
          value !== ""
      );

    if (
      normalizedValues.length === 0
    ) {
      if (skipEmpty) {
        return this;
      }

      this.conditions.push(
        "1 = 0"
      );

      return this;
    }

    const resolvedField =
      this.resolveField(
        field,
        {
          useAlias
        }
      );

    const placeholders =
      normalizedValues
        .map(() => "?")
        .join(", ");

    this.conditions.push(
      `${resolvedField} IN (${placeholders})`
    );

    this.values.push(
      ...normalizedValues
    );

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | WHERE NOT IN
  |--------------------------------------------------------------------------
  */

  whereNotIn(
    field,
    values,
    {
      useAlias = true,
      skipEmpty = true
    } = {}
  ) {
    if (!Array.isArray(values)) {
      return this;
    }

    const normalizedValues =
      values.filter(
        (value) =>
          value !== undefined &&
          value !== null &&
          value !== ""
      );

    if (
      normalizedValues.length === 0
    ) {
      return this;
    }

    const resolvedField =
      this.resolveField(
        field,
        {
          useAlias
        }
      );

    const placeholders =
      normalizedValues
        .map(() => "?")
        .join(", ");

    this.conditions.push(
      `${resolvedField} NOT IN (${placeholders})`
    );

    this.values.push(
      ...normalizedValues
    );

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | NULL Conditions
  |--------------------------------------------------------------------------
  */

  whereNull(
    field,
    {
      useAlias = true
    } = {}
  ) {
    const resolvedField =
      this.resolveField(
        field,
        {
          useAlias
        }
      );

    this.conditions.push(
      `${resolvedField} IS NULL`
    );

    return this;
  }

  whereNotNull(
    field,
    {
      useAlias = true
    } = {}
  ) {
    const resolvedField =
      this.resolveField(
        field,
        {
          useAlias
        }
      );

    this.conditions.push(
      `${resolvedField} IS NOT NULL`
    );

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | LIKE Condition
  |--------------------------------------------------------------------------
  */

  whereLike(
    field,
    value,
    {
      useAlias = true,
      mode = "contains"
    } = {}
  ) {
    if (!this.hasValue(value)) {
      return this;
    }

    const resolvedField =
      this.resolveField(
        field,
        {
          useAlias
        }
      );

    let normalizedValue =
      String(value).trim();

    switch (mode) {
      case "starts_with":
        normalizedValue =
          `${normalizedValue}%`;
        break;

      case "ends_with":
        normalizedValue =
          `%${normalizedValue}`;
        break;

      case "exact":
        break;

      case "contains":
      default:
        normalizedValue =
          `%${normalizedValue}%`;
        break;
    }

    this.conditions.push(
      `${resolvedField} LIKE ?`
    );

    this.values.push(
      normalizedValue
    );

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | Multi-Field Search
  |--------------------------------------------------------------------------
  */

  search(
    fields,
    keyword,
    {
      useAlias = true
    } = {}
  ) {
    if (
      !Array.isArray(fields) ||
      fields.length === 0 ||
      !this.hasValue(keyword)
    ) {
      return this;
    }

    const normalizedKeyword =
      `%${String(keyword).trim()}%`;

    const searchConditions =
      fields.map((field) => {
        const resolvedField =
          this.resolveField(
            field,
            {
              useAlias
            }
          );

        this.values.push(
          normalizedKeyword
        );

        return `${resolvedField} LIKE ?`;
      });

    this.conditions.push(
      `(${searchConditions.join(
        " OR "
      )})`
    );

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | Date Range
  |--------------------------------------------------------------------------
  */

  whereDateRange(
    field,
    dateFrom = null,
    dateTo = null,
    {
      useAlias = true,
      useDateFunction = false
    } = {}
  ) {
    const resolvedField =
      this.resolveField(
        field,
        {
          useAlias
        }
      );

    const sqlField =
      useDateFunction
        ? `DATE(${resolvedField})`
        : resolvedField;

    if (this.hasValue(dateFrom)) {
      this.conditions.push(
        `${sqlField} >= ?`
      );

      this.values.push(dateFrom);
    }

    if (this.hasValue(dateTo)) {
      this.conditions.push(
        `${sqlField} <= ?`
      );

      this.values.push(dateTo);
    }

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | BETWEEN
  |--------------------------------------------------------------------------
  */

  whereBetween(
    field,
    minimum,
    maximum,
    {
      useAlias = true
    } = {}
  ) {
    if (
      !this.hasValue(minimum) ||
      !this.hasValue(maximum)
    ) {
      return this;
    }

    const resolvedField =
      this.resolveField(
        field,
        {
          useAlias
        }
      );

    this.conditions.push(
      `${resolvedField} BETWEEN ? AND ?`
    );

    this.values.push(
      minimum,
      maximum
    );

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | Boolean Condition
  |--------------------------------------------------------------------------
  */

  whereBoolean(
    field,
    value,
    {
      useAlias = true
    } = {}
  ) {
    if (
      value === undefined ||
      value === null ||
      value === ""
    ) {
      return this;
    }

    let normalizedValue;

    if (
      value === true ||
      value === 1 ||
      value === "1" ||
      value === "true"
    ) {
      normalizedValue = 1;
    } else if (
      value === false ||
      value === 0 ||
      value === "0" ||
      value === "false"
    ) {
      normalizedValue = 0;
    } else {
      return this;
    }

    return this.where(
      field,
      normalizedValue,
      {
        useAlias,
        skipEmpty: false
      }
    );
  }

  /*
  |--------------------------------------------------------------------------
  | Grouped OR Conditions
  |--------------------------------------------------------------------------
  */

  whereAny(
    conditions = []
  ) {
    if (
      !Array.isArray(conditions) ||
      conditions.length === 0
    ) {
      return this;
    }

    const sqlParts = [];
    const sqlValues = [];

    conditions.forEach(
      (condition) => {
        if (
          !condition ||
          typeof condition !==
            "object"
        ) {
          return;
        }

        const {
          field,
          value,
          operator = "=",
          useAlias = true
        } = condition;

        if (!this.hasValue(value)) {
          return;
        }

        const allowedOperators =
          new Set([
            "=",
            "!=",
            "<>",
            ">",
            ">=",
            "<",
            "<=",
            "LIKE"
          ]);

        const normalizedOperator =
          String(operator)
            .trim()
            .toUpperCase();

        if (
          !allowedOperators.has(
            normalizedOperator
          )
        ) {
          throw new Error(
            `Query operator is not allowed: ${operator}`
          );
        }

        const resolvedField =
          this.resolveField(
            field,
            {
              useAlias
            }
          );

        sqlParts.push(
          `${resolvedField} ${normalizedOperator} ?`
        );

        sqlValues.push(value);
      }
    );

    if (sqlParts.length > 0) {
      this.conditions.push(
        `(${sqlParts.join(" OR ")})`
      );

      this.values.push(
        ...sqlValues
      );
    }

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | Group By
  |--------------------------------------------------------------------------
  */

  groupBy(
    fields,
    {
      useAlias = true
    } = {}
  ) {
    const normalizedFields =
      Array.isArray(fields)
        ? fields
        : [fields];

    normalizedFields.forEach(
      (field) => {
        const resolvedField =
          this.resolveField(
            field,
            {
              useAlias
            }
          );

        if (
          !this.groupByFields.includes(
            resolvedField
          )
        ) {
          this.groupByFields.push(
            resolvedField
          );
        }
      }
    );

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | HAVING
  |--------------------------------------------------------------------------
  */

  havingRaw(
    condition,
    values = []
  ) {
    if (
      typeof condition !== "string" ||
      !condition.trim()
    ) {
      return this;
    }

    this.havingConditions.push(
      condition.trim()
    );

    if (Array.isArray(values)) {
      this.havingValues.push(
        ...values
      );
    } else {
      this.havingValues.push(
        values
      );
    }

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | ORDER BY
  |--------------------------------------------------------------------------
  */

  orderBy(
    field = null,
    direction = null,
    {
      useAlias = true
    } = {}
  ) {
    let normalizedField =
      field ||
      this.defaultSortField;

    if (!normalizedField) {
      return this;
    }

    if (
      this.allowedSortFields.size >
        0 &&
      !this.allowedSortFields.has(
        normalizedField
      )
    ) {
      normalizedField =
        this.defaultSortField;
    }

    if (!normalizedField) {
      return this;
    }

    const resolvedField =
      this.resolveField(
        normalizedField,
        {
          useAlias,
          allowedFields:
            this.allowedSortFields
        }
      );

    const normalizedDirection =
      direction
        ? this.normalizeDirection(
            direction
          )
        : this.defaultSortDirection;

    this.orderByFields.push(
      `${resolvedField} ${normalizedDirection}`
    );

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | Raw Order By
  |--------------------------------------------------------------------------
  | Developer-controlled SQL ke liye.
  |--------------------------------------------------------------------------
  */

  orderByRaw(orderClause) {
    if (
      typeof orderClause === "string" &&
      orderClause.trim()
    ) {
      this.orderByFields.push(
        orderClause.trim()
      );
    }

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | Pagination
  |--------------------------------------------------------------------------
  */

  paginate(
    page = 1,
    limit = 20,
    maxLimit = 100
  ) {
    const normalizedPage =
      Math.max(
        Number(page) || 1,
        1
      );

    const normalizedLimit =
      Math.min(
        Math.max(
          Number(limit) || 20,
          1
        ),
        Number(maxLimit) || 100
      );

    this.limitValue =
      normalizedLimit;

    this.offsetValue =
      (
        normalizedPage - 1
      ) * normalizedLimit;

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | Limit
  |--------------------------------------------------------------------------
  */

  limit(
    limit,
    offset = 0
  ) {
    const normalizedLimit =
      Math.max(
        Number(limit) || 1,
        1
      );

    const normalizedOffset =
      Math.max(
        Number(offset) || 0,
        0
      );

    this.limitValue =
      normalizedLimit;

    this.offsetValue =
      normalizedOffset;

    return this;
  }

  /*
  |--------------------------------------------------------------------------
  | Build WHERE Clause
  |--------------------------------------------------------------------------
  */

  buildWhere() {
    if (
      this.conditions.length === 0
    ) {
      return {
        sql: "",
        values: []
      };
    }

    return {
      sql: `WHERE ${this.conditions.join(
        " AND "
      )}`,
      values: [...this.values]
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Build GROUP BY
  |--------------------------------------------------------------------------
  */

  buildGroupBy() {
    if (
      this.groupByFields.length === 0
    ) {
      return "";
    }

    return `GROUP BY ${this.groupByFields.join(
      ", "
    )}`;
  }

  /*
  |--------------------------------------------------------------------------
  | Build HAVING
  |--------------------------------------------------------------------------
  */

  buildHaving() {
    if (
      this.havingConditions.length ===
      0
    ) {
      return {
        sql: "",
        values: []
      };
    }

    return {
      sql: `HAVING ${this.havingConditions.join(
        " AND "
      )}`,
      values: [
        ...this.havingValues
      ]
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Build ORDER BY
  |--------------------------------------------------------------------------
  */

  buildOrderBy() {
    if (
      this.orderByFields.length === 0
    ) {
      return "";
    }

    return `ORDER BY ${this.orderByFields.join(
      ", "
    )}`;
  }

  /*
  |--------------------------------------------------------------------------
  | Build Pagination
  |--------------------------------------------------------------------------
  */

  buildPagination() {
    if (
      this.limitValue === null
    ) {
      return {
        sql: "",
        values: []
      };
    }

    return {
      sql: "LIMIT ? OFFSET ?",
      values: [
        Number(this.limitValue),
        Number(
          this.offsetValue || 0
        )
      ]
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Build Complete Query Fragments
  |--------------------------------------------------------------------------
  */

  build() {
    const where =
      this.buildWhere();

    const groupBy =
      this.buildGroupBy();

    const having =
      this.buildHaving();

    const orderBy =
      this.buildOrderBy();

    const pagination =
      this.buildPagination();

    const sql = [
      where.sql,
      groupBy,
      having.sql,
      orderBy,
      pagination.sql
    ]
      .filter(Boolean)
      .join("\n");

    return {
      sql,

      values: [
        ...where.values,
        ...having.values,
        ...pagination.values
      ],

      whereSql:
        where.sql,

      whereValues:
        where.values,

      groupBySql:
        groupBy,

      havingSql:
        having.sql,

      havingValues:
        having.values,

      orderBySql:
        orderBy,

      paginationSql:
        pagination.sql,

      paginationValues:
        pagination.values
    };
  }

  /*
  |--------------------------------------------------------------------------
  | Clone Builder
  |--------------------------------------------------------------------------
  */

  clone({
    includePagination = true,
    includeOrderBy = true
  } = {}) {
    const cloned =
      new QueryBuilder({
        tableAlias:
          this.tableAlias,

        allowedFields: [
          ...this.allowedFields
        ],

        allowedSortFields: [
          ...this
            .allowedSortFields
        ],

        defaultSortField:
          this.defaultSortField,

        defaultSortDirection:
          this
            .defaultSortDirection
      });

    cloned.conditions = [
      ...this.conditions
    ];

    cloned.values = [
      ...this.values
    ];

    cloned.groupByFields = [
      ...this.groupByFields
    ];

    cloned.havingConditions = [
      ...this.havingConditions
    ];

    cloned.havingValues = [
      ...this.havingValues
    ];

    if (includeOrderBy) {
      cloned.orderByFields = [
        ...this.orderByFields
      ];
    }

    if (includePagination) {
      cloned.limitValue =
        this.limitValue;

      cloned.offsetValue =
        this.offsetValue;
    }

    return cloned;
  }

  /*
  |--------------------------------------------------------------------------
  | Reset
  |--------------------------------------------------------------------------
  */

  reset() {
    this.conditions = [];
    this.values = [];

    this.groupByFields = [];
    this.havingConditions = [];
    this.havingValues = [];

    this.orderByFields = [];

    this.limitValue = null;
    this.offsetValue = null;

    return this;
  }
}

module.exports = QueryBuilder;