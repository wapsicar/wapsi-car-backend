const database = require(
  "../../../config/database"
);

/*
|--------------------------------------------------------------------------
| Database Executor
|--------------------------------------------------------------------------
*/

const getExecutor = (
  connection = null
) => {
  return (
    connection ||
    database.getPool()
  );
};

/*
|--------------------------------------------------------------------------
| Create Commission Rule
|--------------------------------------------------------------------------
*/

const create = async (
  {
    vendorId = null,
    serviceId = null,
    vehicleTypeId = null,

    commissionType,
    commissionValue,

    priority = 999,

    status = "active"
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
      INSERT INTO commission_rules (
        vendor_id,
        service_id,
        vehicle_type_id,

        commission_type,
        commission_value,

        priority,
        status,

        created_at,
        updated_at
      )
      VALUES (
        ?, ?, ?,
        ?, ?,
        ?, ?,
        NOW(),
        NOW()
      )
      `,
      [
        vendorId,
        serviceId,
        vehicleTypeId,

        commissionType,
        commissionValue,

        priority,
        status
      ]
    );

  return findById(
    result.insertId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Find By ID
|--------------------------------------------------------------------------
*/

const findById = async (
  ruleId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
      SELECT
        cr.*
      FROM commission_rules cr
      WHERE cr.id = ?
      LIMIT 1
      `,
      [ruleId]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find By ID For Update
|--------------------------------------------------------------------------
*/

const findByIdForUpdate =
  async (
    ruleId,
    connection
  ) => {
    if (!connection) {
      throw new Error(
        "Database transaction connection is required."
      );
    }

    const [rows] =
      await connection.execute(
        `
        SELECT
          cr.*
        FROM commission_rules cr
        WHERE cr.id = ?
        LIMIT 1
        FOR UPDATE
        `,
        [ruleId]
      );

    return rows[0] || null;
  };

/*
|--------------------------------------------------------------------------
| Rule Exists
|--------------------------------------------------------------------------
*/

const exists = async (
  {
    vendorId = null,
    serviceId = null,
    vehicleTypeId = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
      SELECT
        id
      FROM commission_rules

      WHERE
        (
          vendor_id <=> ?
        )
        AND
        (
          service_id <=> ?
        )
        AND
        (
          vehicle_type_id <=> ?
        )

      LIMIT 1
      `,
      [
        vendorId,
        serviceId,
        vehicleTypeId
      ]
    );

  return rows.length > 0;
};

/*
|--------------------------------------------------------------------------
| Update Commission Rule
|--------------------------------------------------------------------------
*/

const update = async (
  ruleId,
  {
    vendorId = null,
    serviceId = null,
    vehicleTypeId = null,

    commissionType,
    commissionValue,

    priority,
    status
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  await executor.execute(
    `
    UPDATE commission_rules

    SET

      vendor_id = ?,

      service_id = ?,

      vehicle_type_id = ?,

      commission_type = ?,

      commission_value = ?,

      priority = ?,

      status = ?,

      updated_at = NOW()

    WHERE id = ?
    `,
    [
      vendorId,
      serviceId,
      vehicleTypeId,

      commissionType,
      commissionValue,

      priority,
      status,

      ruleId
    ]
  );

  return findById(
    ruleId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Update Rule Status
|--------------------------------------------------------------------------
*/

const updateStatus = async (
  ruleId,
  status,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  await executor.execute(
    `
    UPDATE commission_rules

    SET

      status = ?,

      updated_at = NOW()

    WHERE id = ?
    `,
    [
      status,
      ruleId
    ]
  );

  return findById(
    ruleId,
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Activate Rule
|--------------------------------------------------------------------------
*/

const activate = async (
  ruleId,
  connection = null
) => {
  return updateStatus(
    ruleId,
    "active",
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Deactivate Rule
|--------------------------------------------------------------------------
*/

const deactivate = async (
  ruleId,
  connection = null
) => {
  return updateStatus(
    ruleId,
    "inactive",
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Block Rule
|--------------------------------------------------------------------------
*/

const block = async (
  ruleId,
  connection = null
) => {
  return updateStatus(
    ruleId,
    "blocked",
    connection
  );
};

/*
|--------------------------------------------------------------------------
| Delete Rule
|--------------------------------------------------------------------------
| Hard delete intentionally provided.
| If business policy changes later,
| this can be replaced with soft delete.
*/

const deleteRule = async (
  ruleId,
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [result] =
    await executor.execute(
      `
      DELETE
      FROM commission_rules
      WHERE id = ?
      `,
      [ruleId]
    );

  return (
    result.affectedRows > 0
  );
};
/*
|--------------------------------------------------------------------------
| Find Applicable Commission Rule
|--------------------------------------------------------------------------
| Matching priority:
|
| 1. Vendor + Service + Vehicle Type
| 2. Vendor + Service
| 3. Vendor + Vehicle Type
| 4. Vendor
| 5. Service + Vehicle Type
| 6. Service
| 7. Vehicle Type
| 8. Global Default
|
| Agar same matching level par multiple active rules hon,
| to sabse kam priority number wala rule select hoga.
*/

const findApplicableRule = async (
  {
    vendorId,
    serviceId,
    vehicleTypeId
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          cr.*,

          CASE

            WHEN
              cr.vendor_id = ?
              AND cr.service_id = ?
              AND cr.vehicle_type_id = ?
            THEN 1

            WHEN
              cr.vendor_id = ?
              AND cr.service_id = ?
              AND cr.vehicle_type_id IS NULL
            THEN 2

            WHEN
              cr.vendor_id = ?
              AND cr.service_id IS NULL
              AND cr.vehicle_type_id = ?
            THEN 3

            WHEN
              cr.vendor_id = ?
              AND cr.service_id IS NULL
              AND cr.vehicle_type_id IS NULL
            THEN 4

            WHEN
              cr.vendor_id IS NULL
              AND cr.service_id = ?
              AND cr.vehicle_type_id = ?
            THEN 5

            WHEN
              cr.vendor_id IS NULL
              AND cr.service_id = ?
              AND cr.vehicle_type_id IS NULL
            THEN 6

            WHEN
              cr.vendor_id IS NULL
              AND cr.service_id IS NULL
              AND cr.vehicle_type_id = ?
            THEN 7

            WHEN
              cr.vendor_id IS NULL
              AND cr.service_id IS NULL
              AND cr.vehicle_type_id IS NULL
            THEN 8

            ELSE 999

          END AS matching_level

        FROM commission_rules cr

        WHERE cr.status = 'active'

          AND (
            cr.vendor_id = ?
            OR cr.vendor_id IS NULL
          )

          AND (
            cr.service_id = ?
            OR cr.service_id IS NULL
          )

          AND (
            cr.vehicle_type_id = ?
            OR cr.vehicle_type_id IS NULL
          )

        HAVING matching_level < 999

        ORDER BY
          matching_level ASC,
          cr.priority ASC,
          cr.id DESC

        LIMIT 1
      `,
      [
        vendorId,
        serviceId,
        vehicleTypeId,

        vendorId,
        serviceId,

        vendorId,
        vehicleTypeId,

        vendorId,

        serviceId,
        vehicleTypeId,

        serviceId,

        vehicleTypeId,

        vendorId,
        serviceId,
        vehicleTypeId
      ]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Exact Rule
|--------------------------------------------------------------------------
| vendor_id, service_id aur vehicle_type_id ka exact nullable combination.
*/

const findExactRule = async (
  {
    vendorId = null,
    serviceId = null,
    vehicleTypeId = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          cr.*
        FROM commission_rules cr

        WHERE cr.vendor_id <=> ?
          AND cr.service_id <=> ?
          AND cr.vehicle_type_id <=> ?

        ORDER BY
          cr.priority ASC,
          cr.id DESC

        LIMIT 1
      `,
      [
        vendorId,
        serviceId,
        vehicleTypeId
      ]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Exact Active Rule
|--------------------------------------------------------------------------
*/

const findExactActiveRule = async (
  {
    vendorId = null,
    serviceId = null,
    vehicleTypeId = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          cr.*
        FROM commission_rules cr

        WHERE cr.vendor_id <=> ?
          AND cr.service_id <=> ?
          AND cr.vehicle_type_id <=> ?
          AND cr.status = 'active'

        ORDER BY
          cr.priority ASC,
          cr.id DESC

        LIMIT 1
      `,
      [
        vendorId,
        serviceId,
        vehicleTypeId
      ]
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Exact Rule Exists Except Current Rule
|--------------------------------------------------------------------------
| Rule update ke waqt duplicate combination detect karne ke liye.
*/

const existsExceptId = async (
  {
    ruleId,
    vendorId = null,
    serviceId = null,
    vehicleTypeId = null
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          cr.id
        FROM commission_rules cr

        WHERE cr.id <> ?
          AND cr.vendor_id <=> ?
          AND cr.service_id <=> ?
          AND cr.vehicle_type_id <=> ?

        LIMIT 1
      `,
      [
        ruleId,
        vendorId,
        serviceId,
        vehicleTypeId
      ]
    );

  return rows.length > 0;
};

/*
|--------------------------------------------------------------------------
| Get Active Rules
|--------------------------------------------------------------------------
*/

const getActiveRules = async (
  {
    limit = 100,
    offset = 0
  } = {},
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const normalizedLimit =
    Math.max(
      1,
      Number(limit) || 100
    );

  const normalizedOffset =
    Math.max(
      0,
      Number(offset) || 0
    );

  const [rows] =
    await executor.execute(
      `
        SELECT
          cr.*
        FROM commission_rules cr

        WHERE cr.status = 'active'

        ORDER BY
          cr.priority ASC,
          cr.id DESC

        LIMIT ?
        OFFSET ?
      `,
      [
        normalizedLimit,
        normalizedOffset
      ]
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Get Vendor Rules
|--------------------------------------------------------------------------
| Vendor-specific tamam rules return karega.
*/

const getVendorRules = async (
  {
    vendorId,
    status = null,
    limit = 100,
    offset = 0
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const normalizedLimit =
    Math.max(
      1,
      Number(limit) || 100
    );

  const normalizedOffset =
    Math.max(
      0,
      Number(offset) || 0
    );

  let sql = `
    SELECT
      cr.*
    FROM commission_rules cr

    WHERE cr.vendor_id = ?
  `;

  const values = [
    vendorId
  ];

  if (status) {
    sql += `
      AND cr.status = ?
    `;

    values.push(
      status
    );
  }

  sql += `
    ORDER BY
      cr.priority ASC,
      cr.id DESC

    LIMIT ?
    OFFSET ?
  `;

  values.push(
    normalizedLimit,
    normalizedOffset
  );

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Get Service Rules
|--------------------------------------------------------------------------
| Vendor-specific aur global dono service rules optionally filter ho sakte hain.
*/

const getServiceRules = async (
  {
    serviceId,
    vendorId = undefined,
    status = null,
    limit = 100,
    offset = 0
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const normalizedLimit =
    Math.max(
      1,
      Number(limit) || 100
    );

  const normalizedOffset =
    Math.max(
      0,
      Number(offset) || 0
    );

  let sql = `
    SELECT
      cr.*
    FROM commission_rules cr

    WHERE cr.service_id = ?
  `;

  const values = [
    serviceId
  ];

  if (vendorId !== undefined) {
    sql += `
      AND cr.vendor_id <=> ?
    `;

    values.push(
      vendorId
    );
  }

  if (status) {
    sql += `
      AND cr.status = ?
    `;

    values.push(
      status
    );
  }

  sql += `
    ORDER BY
      cr.priority ASC,
      cr.id DESC

    LIMIT ?
    OFFSET ?
  `;

  values.push(
    normalizedLimit,
    normalizedOffset
  );

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Get Vehicle Type Rules
|--------------------------------------------------------------------------
*/

const getVehicleTypeRules = async (
  {
    vehicleTypeId,
    vendorId = undefined,
    serviceId = undefined,
    status = null,
    limit = 100,
    offset = 0
  },
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const normalizedLimit =
    Math.max(
      1,
      Number(limit) || 100
    );

  const normalizedOffset =
    Math.max(
      0,
      Number(offset) || 0
    );

  let sql = `
    SELECT
      cr.*
    FROM commission_rules cr

    WHERE cr.vehicle_type_id = ?
  `;

  const values = [
    vehicleTypeId
  ];

  if (vendorId !== undefined) {
    sql += `
      AND cr.vendor_id <=> ?
    `;

    values.push(
      vendorId
    );
  }

  if (serviceId !== undefined) {
    sql += `
      AND cr.service_id <=> ?
    `;

    values.push(
      serviceId
    );
  }

  if (status) {
    sql += `
      AND cr.status = ?
    `;

    values.push(
      status
    );
  }

  sql += `
    ORDER BY
      cr.priority ASC,
      cr.id DESC

    LIMIT ?
    OFFSET ?
  `;

  values.push(
    normalizedLimit,
    normalizedOffset
  );

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Get Global Default Rules
|--------------------------------------------------------------------------
| Vendor, service aur vehicle type sab NULL hon.
*/

const getGlobalDefaultRules = async (
  {
    status = null,
    limit = 100,
    offset = 0
  } = {},
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const normalizedLimit =
    Math.max(
      1,
      Number(limit) || 100
    );

  const normalizedOffset =
    Math.max(
      0,
      Number(offset) || 0
    );

  let sql = `
    SELECT
      cr.*
    FROM commission_rules cr

    WHERE cr.vendor_id IS NULL
      AND cr.service_id IS NULL
      AND cr.vehicle_type_id IS NULL
  `;

  const values = [];

  if (status) {
    sql += `
      AND cr.status = ?
    `;

    values.push(
      status
    );
  }

  sql += `
    ORDER BY
      cr.priority ASC,
      cr.id DESC

    LIMIT ?
    OFFSET ?
  `;

  values.push(
    normalizedLimit,
    normalizedOffset
  );

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| List Commission Rules
|--------------------------------------------------------------------------
*/

const list = async (
  {
    vendorId = undefined,
    serviceId = undefined,
    vehicleTypeId = undefined,

    commissionType = null,
    status = null,

    minimumCommissionValue = null,
    maximumCommissionValue = null,

    minimumPriority = null,
    maximumPriority = null,

    scope = null,

    limit = 20,
    offset = 0
  } = {},
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const normalizedLimit =
    Math.max(
      1,
      Number(limit) || 20
    );

  const normalizedOffset =
    Math.max(
      0,
      Number(offset) || 0
    );

  let sql = `
    SELECT
      cr.*,

      CASE

        WHEN
          cr.vendor_id IS NOT NULL
          AND cr.service_id IS NOT NULL
          AND cr.vehicle_type_id IS NOT NULL
        THEN 'vendor_service_vehicle'

        WHEN
          cr.vendor_id IS NOT NULL
          AND cr.service_id IS NOT NULL
          AND cr.vehicle_type_id IS NULL
        THEN 'vendor_service'

        WHEN
          cr.vendor_id IS NOT NULL
          AND cr.service_id IS NULL
          AND cr.vehicle_type_id IS NOT NULL
        THEN 'vendor_vehicle'

        WHEN
          cr.vendor_id IS NOT NULL
          AND cr.service_id IS NULL
          AND cr.vehicle_type_id IS NULL
        THEN 'vendor'

        WHEN
          cr.vendor_id IS NULL
          AND cr.service_id IS NOT NULL
          AND cr.vehicle_type_id IS NOT NULL
        THEN 'service_vehicle'

        WHEN
          cr.vendor_id IS NULL
          AND cr.service_id IS NOT NULL
          AND cr.vehicle_type_id IS NULL
        THEN 'service'

        WHEN
          cr.vendor_id IS NULL
          AND cr.service_id IS NULL
          AND cr.vehicle_type_id IS NOT NULL
        THEN 'vehicle'

        ELSE 'global_default'

      END AS rule_scope

    FROM commission_rules cr

    WHERE 1 = 1
  `;

  const values = [];

  if (vendorId !== undefined) {
    sql += `
      AND cr.vendor_id <=> ?
    `;

    values.push(
      vendorId
    );
  }

  if (serviceId !== undefined) {
    sql += `
      AND cr.service_id <=> ?
    `;

    values.push(
      serviceId
    );
  }

  if (vehicleTypeId !== undefined) {
    sql += `
      AND cr.vehicle_type_id <=> ?
    `;

    values.push(
      vehicleTypeId
    );
  }

  if (commissionType) {
    sql += `
      AND cr.commission_type = ?
    `;

    values.push(
      commissionType
    );
  }

  if (status) {
    sql += `
      AND cr.status = ?
    `;

    values.push(
      status
    );
  }

  if (
    minimumCommissionValue !== null &&
    minimumCommissionValue !== undefined
  ) {
    sql += `
      AND cr.commission_value >= ?
    `;

    values.push(
      minimumCommissionValue
    );
  }

  if (
    maximumCommissionValue !== null &&
    maximumCommissionValue !== undefined
  ) {
    sql += `
      AND cr.commission_value <= ?
    `;

    values.push(
      maximumCommissionValue
    );
  }

  if (
    minimumPriority !== null &&
    minimumPriority !== undefined
  ) {
    sql += `
      AND cr.priority >= ?
    `;

    values.push(
      minimumPriority
    );
  }

  if (
    maximumPriority !== null &&
    maximumPriority !== undefined
  ) {
    sql += `
      AND cr.priority <= ?
    `;

    values.push(
      maximumPriority
    );
  }

  if (scope) {
    switch (scope) {
      case "vendor_service_vehicle":
        sql += `
          AND cr.vendor_id IS NOT NULL
          AND cr.service_id IS NOT NULL
          AND cr.vehicle_type_id IS NOT NULL
        `;
        break;

      case "vendor_service":
        sql += `
          AND cr.vendor_id IS NOT NULL
          AND cr.service_id IS NOT NULL
          AND cr.vehicle_type_id IS NULL
        `;
        break;

      case "vendor_vehicle":
        sql += `
          AND cr.vendor_id IS NOT NULL
          AND cr.service_id IS NULL
          AND cr.vehicle_type_id IS NOT NULL
        `;
        break;

      case "vendor":
        sql += `
          AND cr.vendor_id IS NOT NULL
          AND cr.service_id IS NULL
          AND cr.vehicle_type_id IS NULL
        `;
        break;

      case "service_vehicle":
        sql += `
          AND cr.vendor_id IS NULL
          AND cr.service_id IS NOT NULL
          AND cr.vehicle_type_id IS NOT NULL
        `;
        break;

      case "service":
        sql += `
          AND cr.vendor_id IS NULL
          AND cr.service_id IS NOT NULL
          AND cr.vehicle_type_id IS NULL
        `;
        break;

      case "vehicle":
        sql += `
          AND cr.vendor_id IS NULL
          AND cr.service_id IS NULL
          AND cr.vehicle_type_id IS NOT NULL
        `;
        break;

      case "global_default":
        sql += `
          AND cr.vendor_id IS NULL
          AND cr.service_id IS NULL
          AND cr.vehicle_type_id IS NULL
        `;
        break;

      default:
        break;
    }
  }

  sql += `
    ORDER BY
      cr.priority ASC,
      cr.id DESC

    LIMIT ?
    OFFSET ?
  `;

  values.push(
    normalizedLimit,
    normalizedOffset
  );

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return rows;
};

/*
|--------------------------------------------------------------------------
| Count Commission Rules
|--------------------------------------------------------------------------
*/

const count = async (
  {
    vendorId = undefined,
    serviceId = undefined,
    vehicleTypeId = undefined,

    commissionType = null,
    status = null,

    minimumCommissionValue = null,
    maximumCommissionValue = null,

    minimumPriority = null,
    maximumPriority = null,

    scope = null
  } = {},
  connection = null
) => {
  const executor =
    getExecutor(connection);

  let sql = `
    SELECT
      COUNT(*) AS total
    FROM commission_rules cr

    WHERE 1 = 1
  `;

  const values = [];

  if (vendorId !== undefined) {
    sql += `
      AND cr.vendor_id <=> ?
    `;

    values.push(
      vendorId
    );
  }

  if (serviceId !== undefined) {
    sql += `
      AND cr.service_id <=> ?
    `;

    values.push(
      serviceId
    );
  }

  if (vehicleTypeId !== undefined) {
    sql += `
      AND cr.vehicle_type_id <=> ?
    `;

    values.push(
      vehicleTypeId
    );
  }

  if (commissionType) {
    sql += `
      AND cr.commission_type = ?
    `;

    values.push(
      commissionType
    );
  }

  if (status) {
    sql += `
      AND cr.status = ?
    `;

    values.push(
      status
    );
  }

  if (
    minimumCommissionValue !== null &&
    minimumCommissionValue !== undefined
  ) {
    sql += `
      AND cr.commission_value >= ?
    `;

    values.push(
      minimumCommissionValue
    );
  }

  if (
    maximumCommissionValue !== null &&
    maximumCommissionValue !== undefined
  ) {
    sql += `
      AND cr.commission_value <= ?
    `;

    values.push(
      maximumCommissionValue
    );
  }

  if (
    minimumPriority !== null &&
    minimumPriority !== undefined
  ) {
    sql += `
      AND cr.priority >= ?
    `;

    values.push(
      minimumPriority
    );
  }

  if (
    maximumPriority !== null &&
    maximumPriority !== undefined
  ) {
    sql += `
      AND cr.priority <= ?
    `;

    values.push(
      maximumPriority
    );
  }

  if (scope) {
    switch (scope) {
      case "vendor_service_vehicle":
        sql += `
          AND cr.vendor_id IS NOT NULL
          AND cr.service_id IS NOT NULL
          AND cr.vehicle_type_id IS NOT NULL
        `;
        break;

      case "vendor_service":
        sql += `
          AND cr.vendor_id IS NOT NULL
          AND cr.service_id IS NOT NULL
          AND cr.vehicle_type_id IS NULL
        `;
        break;

      case "vendor_vehicle":
        sql += `
          AND cr.vendor_id IS NOT NULL
          AND cr.service_id IS NULL
          AND cr.vehicle_type_id IS NOT NULL
        `;
        break;

      case "vendor":
        sql += `
          AND cr.vendor_id IS NOT NULL
          AND cr.service_id IS NULL
          AND cr.vehicle_type_id IS NULL
        `;
        break;

      case "service_vehicle":
        sql += `
          AND cr.vendor_id IS NULL
          AND cr.service_id IS NOT NULL
          AND cr.vehicle_type_id IS NOT NULL
        `;
        break;

      case "service":
        sql += `
          AND cr.vendor_id IS NULL
          AND cr.service_id IS NOT NULL
          AND cr.vehicle_type_id IS NULL
        `;
        break;

      case "vehicle":
        sql += `
          AND cr.vendor_id IS NULL
          AND cr.service_id IS NULL
          AND cr.vehicle_type_id IS NOT NULL
        `;
        break;

      case "global_default":
        sql += `
          AND cr.vendor_id IS NULL
          AND cr.service_id IS NULL
          AND cr.vehicle_type_id IS NULL
        `;
        break;

      default:
        break;
    }
  }

  const [rows] =
    await executor.execute(
      sql,
      values
    );

  return Number(
    rows[0]?.total || 0
  );
};

/*
|--------------------------------------------------------------------------
| Get Rule Statistics
|--------------------------------------------------------------------------
*/

const getStatistics = async (
  connection = null
) => {
  const executor =
    getExecutor(connection);

  const [rows] =
    await executor.execute(
      `
        SELECT
          COUNT(*) AS total_rules,

          SUM(
            CASE
              WHEN status = 'active'
                THEN 1
              ELSE 0
            END
          ) AS active_rules,

          SUM(
            CASE
              WHEN status = 'inactive'
                THEN 1
              ELSE 0
            END
          ) AS inactive_rules,

          SUM(
            CASE
              WHEN status = 'blocked'
                THEN 1
              ELSE 0
            END
          ) AS blocked_rules,

          SUM(
            CASE
              WHEN commission_type = 'percentage'
                THEN 1
              ELSE 0
            END
          ) AS percentage_rules,

          SUM(
            CASE
              WHEN commission_type = 'fixed'
                THEN 1
              ELSE 0
            END
          ) AS fixed_rules,

          SUM(
            CASE
              WHEN vendor_id IS NULL
                AND service_id IS NULL
                AND vehicle_type_id IS NULL
              THEN 1
              ELSE 0
            END
          ) AS global_default_rules,

          COALESCE(
            MIN(priority),
            0
          ) AS minimum_priority,

          COALESCE(
            MAX(priority),
            0
          ) AS maximum_priority

        FROM commission_rules
      `
    );

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  create,

  findById,
  findByIdForUpdate,

  exists,
  existsExceptId,

  findExactRule,
  findExactActiveRule,
  findApplicableRule,

  update,

  updateStatus,
  activate,
  deactivate,
  block,

  deleteRule,

  getActiveRules,
  getVendorRules,
  getServiceRules,
  getVehicleTypeRules,
  getGlobalDefaultRules,

  list,
  count,

  getStatistics
};