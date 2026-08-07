const database = require("../../../config/database");

/*
|--------------------------------------------------------------------------
| Find Admin by Email
|--------------------------------------------------------------------------
*/

const findByEmail = async (email) => {
  const sql = `
    SELECT
      a.id,
      a.name,
      a.email,
      a.mobile,
      a.password_hash,
      a.role_id,
      a.status,
      a.last_login_at,
      a.created_at,
      a.updated_at,
      r.role_name,
      r.description AS role_description,
      r.status AS role_status
    FROM admins AS a
    INNER JOIN roles AS r
      ON r.id = a.role_id
    WHERE LOWER(a.email) = LOWER(:email)
      AND a.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    email
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Admin by Mobile
|--------------------------------------------------------------------------
*/

const findByMobile = async (mobile) => {
  const sql = `
    SELECT
      a.id,
      a.name,
      a.email,
      a.mobile,
      a.password_hash,
      a.role_id,
      a.status,
      a.last_login_at,
      a.created_at,
      a.updated_at,
      r.role_name,
      r.description AS role_description,
      r.status AS role_status
    FROM admins AS a
    INNER JOIN roles AS r
      ON r.id = a.role_id
    WHERE a.mobile = :mobile
      AND a.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    mobile
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Admin by Email or Mobile
|--------------------------------------------------------------------------
*/

const findByLoginIdentifier = async (identifier) => {
  const sql = `
    SELECT
      a.id,
      a.name,
      a.email,
      a.mobile,
      a.password_hash,
      a.role_id,
      a.status,
      a.last_login_at,
      a.created_at,
      a.updated_at,
      r.role_name,
      r.description AS role_description,
      r.status AS role_status
    FROM admins AS a
    INNER JOIN roles AS r
      ON r.id = a.role_id
    WHERE (
      LOWER(a.email) = LOWER(:identifier)
      OR a.mobile = :identifier
    )
      AND a.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    identifier
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Admin by ID
|--------------------------------------------------------------------------
*/

const findById = async (adminId) => {
  const sql = `
    SELECT
      a.id,
      a.name,
      a.email,
      a.mobile,
      a.role_id,
      a.status,
      a.last_login_at,
      a.created_at,
      a.updated_at,
      r.role_name,
      r.description AS role_description,
      r.status AS role_status
    FROM admins AS a
    INNER JOIN roles AS r
      ON r.id = a.role_id
    WHERE a.id = :adminId
      AND a.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    adminId
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Admin Permissions
|--------------------------------------------------------------------------
| permissions.permission_key base module key hai.
| role_permissions ke boolean columns se final permission keys banti hain:
|
| vendors.view
| vendors.create
| vendors.edit
| vendors.delete
| vendors.approve
*/

const getPermissionsByRoleId = async (roleId) => {
  const sql = `
    SELECT
      p.permission_key,
      p.module_name,
      rp.can_view,
      rp.can_create,
      rp.can_edit,
      rp.can_delete,
      rp.can_approve
    FROM role_permissions AS rp
    INNER JOIN permissions AS p
      ON p.id = rp.permission_id
    WHERE rp.role_id = :roleId
    ORDER BY p.module_name ASC, p.permission_key ASC
  `;

  const rows = await database.query(sql, {
    roleId
  });

  const permissions = [];

  rows.forEach((row) => {
    const baseKey = String(
      row.permission_key || row.module_name || ""
    )
      .trim()
      .toLowerCase();

    if (!baseKey) {
      return;
    }

    if (row.can_view) {
      permissions.push(`${baseKey}.view`);
    }

    if (row.can_create) {
      permissions.push(`${baseKey}.create`);
    }

    if (row.can_edit) {
      permissions.push(`${baseKey}.edit`);
    }

    if (row.can_delete) {
      permissions.push(`${baseKey}.delete`);
    }

    if (row.can_approve) {
      permissions.push(`${baseKey}.approve`);
    }
  });

  return [...new Set(permissions)];
};

/*
|--------------------------------------------------------------------------
| Get Complete Admin Authentication Profile
|--------------------------------------------------------------------------
*/

const getAuthenticationProfile = async (adminId) => {
  const admin = await findById(adminId);

  if (!admin) {
    return null;
  }

  const permissions = await getPermissionsByRoleId(
    admin.role_id
  );

  return {
    ...admin,
    permissions
  };
};

/*
|--------------------------------------------------------------------------
| Update Last Login
|--------------------------------------------------------------------------
*/

const updateLastLogin = async (adminId) => {
  const sql = `
    UPDATE admins
    SET last_login_at = NOW()
    WHERE id = :adminId
      AND deleted_at IS NULL
  `;

  const result = await database.query(sql, {
    adminId
  });

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| Update Password Hash
|--------------------------------------------------------------------------
*/

const updatePasswordHash = async ({
  adminId,
  passwordHash
}) => {
  const sql = `
    UPDATE admins
    SET
      password_hash = :passwordHash,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = :adminId
      AND deleted_at IS NULL
  `;

  const result = await database.query(sql, {
    adminId,
    passwordHash
  });

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| Check Email Exists
|--------------------------------------------------------------------------
*/

const emailExists = async (
  email,
  excludeAdminId = null
) => {
  const sql = `
    SELECT id
    FROM admins
    WHERE LOWER(email) = LOWER(:email)
      AND deleted_at IS NULL
      AND (
        :excludeAdminId IS NULL
        OR id <> :excludeAdminId
      )
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    email,
    excludeAdminId
  });

  return Boolean(rows[0]);
};

/*
|--------------------------------------------------------------------------
| Check Mobile Exists
|--------------------------------------------------------------------------
*/

const mobileExists = async (
  mobile,
  excludeAdminId = null
) => {
  const sql = `
    SELECT id
    FROM admins
    WHERE mobile = :mobile
      AND deleted_at IS NULL
      AND (
        :excludeAdminId IS NULL
        OR id <> :excludeAdminId
      )
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    mobile,
    excludeAdminId
  });

  return Boolean(rows[0]);
};

/*
|--------------------------------------------------------------------------
| Find Active Admin for Token Refresh
|--------------------------------------------------------------------------
*/

const findActiveById = async (adminId) => {
  const sql = `
    SELECT
      a.id,
      a.name,
      a.email,
      a.mobile,
      a.role_id,
      a.status,
      a.last_login_at,
      r.role_name,
      r.status AS role_status
    FROM admins AS a
    INNER JOIN roles AS r
      ON r.id = a.role_id
    WHERE a.id = :adminId
      AND a.status = 'active'
      AND r.status = 'active'
      AND a.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    adminId
  });

  return rows[0] || null;
};

module.exports = {
  findByEmail,
  findByMobile,
  findByLoginIdentifier,
  findById,
  findActiveById,
  getPermissionsByRoleId,
  getAuthenticationProfile,
  updateLastLogin,
  updatePasswordHash,
  emailExists,
  mobileExists
};