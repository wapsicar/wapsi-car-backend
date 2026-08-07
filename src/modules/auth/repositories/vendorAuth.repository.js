const database = require("../../../config/database");

/*
|--------------------------------------------------------------------------
| Common Vendor Select
|--------------------------------------------------------------------------
*/

const vendorAuthSelect = `
  SELECT
    v.id,
    v.vendor_name,
    v.owner_name,
    v.mobile,
    v.alternate_mobile,
    v.email,
    v.password_hash,
    v.cnic,
    v.ntn,
    v.address,
    v.city_id,
    v.logo_url,
    v.commission_percentage,
    v.minimum_wallet_balance,
    v.status,
    v.approved_at,
    v.approved_by_admin_id,
    v.last_login_at,
    v.created_at,
    v.updated_at,
    c.city_name,
    c.province_name,
    vw.id AS wallet_id,
    COALESCE(vw.balance, 0) AS wallet_balance,
    COALESCE(vw.total_credit, 0) AS wallet_total_credit,
    COALESCE(vw.total_debit, 0) AS wallet_total_debit,
    vw.status AS wallet_status
  FROM vendors AS v
  INNER JOIN cities AS c
    ON c.id = v.city_id
  LEFT JOIN vendor_wallets AS vw
    ON vw.vendor_id = v.id
`;

/*
|--------------------------------------------------------------------------
| Find Vendor by Email
|--------------------------------------------------------------------------
*/

const findByEmail = async (email) => {
  const sql = `
    ${vendorAuthSelect}
    WHERE LOWER(v.email) = LOWER(:email)
      AND v.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    email
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Vendor by Mobile
|--------------------------------------------------------------------------
*/

const findByMobile = async (mobile) => {
  const sql = `
    ${vendorAuthSelect}
    WHERE v.mobile = :mobile
      AND v.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    mobile
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Vendor by Email or Mobile
|--------------------------------------------------------------------------
*/

const findByLoginIdentifier = async (identifier) => {
  const sql = `
    ${vendorAuthSelect}
    WHERE (
      LOWER(v.email) = LOWER(:identifier)
      OR v.mobile = :identifier
    )
      AND v.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    identifier
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Vendor by ID
|--------------------------------------------------------------------------
*/

const findById = async (vendorId) => {
  const sql = `
    ${vendorAuthSelect}
    WHERE v.id = :vendorId
      AND v.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    vendorId
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Active Vendor by ID
|--------------------------------------------------------------------------
| Refresh token aur protected vendor session ke liye.
*/

const findActiveById = async (vendorId) => {
  const sql = `
    ${vendorAuthSelect}
    WHERE v.id = :vendorId
      AND v.status = 'active'
      AND v.deleted_at IS NULL
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    vendorId
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Get Vendor Authentication Profile
|--------------------------------------------------------------------------
*/

const getAuthenticationProfile = async (vendorId) => {
  return findById(vendorId);
};

/*
|--------------------------------------------------------------------------
| Update Last Login
|--------------------------------------------------------------------------
*/

const updateLastLogin = async (vendorId) => {
  const sql = `
    UPDATE vendors
    SET last_login_at = NOW()
    WHERE id = :vendorId
      AND deleted_at IS NULL
  `;

  const result = await database.query(sql, {
    vendorId
  });

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| Update Password
|--------------------------------------------------------------------------
*/

const updatePasswordHash = async ({
  vendorId,
  passwordHash
}) => {
  const sql = `
    UPDATE vendors
    SET
      password_hash = :passwordHash,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = :vendorId
      AND deleted_at IS NULL
  `;

  const result = await database.query(sql, {
    vendorId,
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
  excludeVendorId = null
) => {
  const sql = `
    SELECT id
    FROM vendors
    WHERE LOWER(email) = LOWER(:email)
      AND deleted_at IS NULL
      AND (
        :excludeVendorId IS NULL
        OR id <> :excludeVendorId
      )
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    email,
    excludeVendorId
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
  excludeVendorId = null
) => {
  const sql = `
    SELECT id
    FROM vendors
    WHERE mobile = :mobile
      AND deleted_at IS NULL
      AND (
        :excludeVendorId IS NULL
        OR id <> :excludeVendorId
      )
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    mobile,
    excludeVendorId
  });

  return Boolean(rows[0]);
};

/*
|--------------------------------------------------------------------------
| Check CNIC Exists
|--------------------------------------------------------------------------
*/

const cnicExists = async (
  cnic,
  excludeVendorId = null
) => {
  const sql = `
    SELECT id
    FROM vendors
    WHERE cnic = :cnic
      AND deleted_at IS NULL
      AND (
        :excludeVendorId IS NULL
        OR id <> :excludeVendorId
      )
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    cnic,
    excludeVendorId
  });

  return Boolean(rows[0]);
};

/*
|--------------------------------------------------------------------------
| Get Vendor Services
|--------------------------------------------------------------------------
*/

const getServices = async (vendorId) => {
  const sql = `
    SELECT
      vs.service_id,
      s.service_key,
      s.service_name,
      vs.status
    FROM vendor_services AS vs
    INNER JOIN services AS s
      ON s.id = vs.service_id
    WHERE vs.vendor_id = :vendorId
      AND vs.status = 'active'
      AND s.status = 'active'
    ORDER BY s.service_name ASC
  `;

  return database.query(sql, {
    vendorId
  });
};

/*
|--------------------------------------------------------------------------
| Get Vendor Service Cities
|--------------------------------------------------------------------------
*/

const getServiceCities = async (vendorId) => {
  const sql = `
    SELECT
      vsc.city_id,
      c.city_name,
      c.province_name,
      vsc.status
    FROM vendor_service_cities AS vsc
    INNER JOIN cities AS c
      ON c.id = vsc.city_id
    WHERE vsc.vendor_id = :vendorId
      AND vsc.status = 'active'
      AND c.status = 'active'
    ORDER BY c.city_name ASC
  `;

  return database.query(sql, {
    vendorId
  });
};

/*
|--------------------------------------------------------------------------
| Get Vendor Vehicle Types
|--------------------------------------------------------------------------
*/

const getVehicleTypes = async (vendorId) => {
  const sql = `
    SELECT
      vvt.vehicle_type_id,
      vt.vehicle_name,
      vt.seating_capacity,
      vt.image_url,
      vvt.status
    FROM vendor_vehicle_types AS vvt
    INNER JOIN vehicle_types AS vt
      ON vt.id = vvt.vehicle_type_id
    WHERE vvt.vendor_id = :vendorId
      AND vvt.status = 'active'
      AND vt.status = 'active'
    ORDER BY vt.sort_order ASC, vt.vehicle_name ASC
  `;

  return database.query(sql, {
    vendorId
  });
};

/*
|--------------------------------------------------------------------------
| Get Complete Vendor Profile
|--------------------------------------------------------------------------
*/

const getCompleteProfile = async (vendorId) => {
  const vendor = await findById(vendorId);

  if (!vendor) {
    return null;
  }

  const [services, serviceCities, vehicleTypes] =
    await Promise.all([
      getServices(vendorId),
      getServiceCities(vendorId),
      getVehicleTypes(vendorId)
    ]);

  return {
    ...vendor,
    services,
    service_cities: serviceCities,
    vehicle_types: vehicleTypes
  };
};

module.exports = {
  findByEmail,
  findByMobile,
  findByLoginIdentifier,
  findById,
  findActiveById,
  getAuthenticationProfile,
  getCompleteProfile,
  updateLastLogin,
  updatePasswordHash,
  emailExists,
  mobileExists,
  cnicExists,
  getServices,
  getServiceCities,
  getVehicleTypes
};