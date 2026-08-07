const database = require("../../../config/database");

/*
|--------------------------------------------------------------------------
| Create Refresh Token Record
|--------------------------------------------------------------------------
| Database mein raw refresh token save nahi hoga.
| Sirf SHA-256 hash save hoga.
*/

const create = async ({
  userType,
  userId,
  tokenHash,
  deviceName = null,
  ipAddress = null,
  expiresAt
}) => {
  const sql = `
    INSERT INTO refresh_tokens (
      user_type,
      user_id,
      token_hash,
      device_name,
      ip_address,
      expires_at,
      created_at
    )
    VALUES (
      :userType,
      :userId,
      :tokenHash,
      :deviceName,
      :ipAddress,
      :expiresAt,
      NOW()
    )
  `;

  const result = await database.query(sql, {
    userType,
    userId,
    tokenHash,
    deviceName,
    ipAddress,
    expiresAt
  });

  return {
    id: result.insertId,
    user_type: userType,
    user_id: userId,
    token_hash: tokenHash,
    device_name: deviceName,
    ip_address: ipAddress,
    expires_at: expiresAt
  };
};

/*
|--------------------------------------------------------------------------
| Find Token by Hash
|--------------------------------------------------------------------------
*/

const findByTokenHash = async (tokenHash) => {
  const sql = `
    SELECT
      id,
      user_type,
      user_id,
      token_hash,
      device_name,
      ip_address,
      expires_at,
      revoked_at,
      created_at
    FROM refresh_tokens
    WHERE token_hash = :tokenHash
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    tokenHash
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Active Token
|--------------------------------------------------------------------------
| Token active tab maana jayega jab:
| - token hash match kare
| - revoked_at null ho
| - expires_at future mein ho
*/

const findActiveByTokenHash = async (tokenHash) => {
  const sql = `
    SELECT
      id,
      user_type,
      user_id,
      token_hash,
      device_name,
      ip_address,
      expires_at,
      revoked_at,
      created_at
    FROM refresh_tokens
    WHERE token_hash = :tokenHash
      AND revoked_at IS NULL
      AND expires_at > NOW()
    LIMIT 1
  `;

  const rows = await database.query(sql, {
    tokenHash
  });

  return rows[0] || null;
};

/*
|--------------------------------------------------------------------------
| Find Active Tokens for Account
|--------------------------------------------------------------------------
*/

const findActiveByUser = async ({
  userType,
  userId
}) => {
  const sql = `
    SELECT
      id,
      user_type,
      user_id,
      device_name,
      ip_address,
      expires_at,
      created_at
    FROM refresh_tokens
    WHERE user_type = :userType
      AND user_id = :userId
      AND revoked_at IS NULL
      AND expires_at > NOW()
    ORDER BY created_at DESC
  `;

  return database.query(sql, {
    userType,
    userId
  });
};

/*
|--------------------------------------------------------------------------
| Revoke One Token
|--------------------------------------------------------------------------
*/

const revokeByTokenHash = async (tokenHash) => {
  const sql = `
    UPDATE refresh_tokens
    SET revoked_at = NOW()
    WHERE token_hash = :tokenHash
      AND revoked_at IS NULL
  `;

  const result = await database.query(sql, {
    tokenHash
  });

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| Revoke Token by ID
|--------------------------------------------------------------------------
*/

const revokeById = async (id) => {
  const sql = `
    UPDATE refresh_tokens
    SET revoked_at = NOW()
    WHERE id = :id
      AND revoked_at IS NULL
  `;

  const result = await database.query(sql, {
    id
  });

  return result.affectedRows > 0;
};

/*
|--------------------------------------------------------------------------
| Revoke All Tokens for Account
|--------------------------------------------------------------------------
| Logout from all devices ke liye.
*/

const revokeAllByUser = async ({
  userType,
  userId
}) => {
  const sql = `
    UPDATE refresh_tokens
    SET revoked_at = NOW()
    WHERE user_type = :userType
      AND user_id = :userId
      AND revoked_at IS NULL
  `;

  const result = await database.query(sql, {
    userType,
    userId
  });

  return result.affectedRows;
};

/*
|--------------------------------------------------------------------------
| Revoke Other Devices
|--------------------------------------------------------------------------
| Current token active rahega, baaki sab revoke ho jayenge.
*/

const revokeOtherTokens = async ({
  userType,
  userId,
  currentTokenHash
}) => {
  const sql = `
    UPDATE refresh_tokens
    SET revoked_at = NOW()
    WHERE user_type = :userType
      AND user_id = :userId
      AND token_hash <> :currentTokenHash
      AND revoked_at IS NULL
  `;

  const result = await database.query(sql, {
    userType,
    userId,
    currentTokenHash
  });

  return result.affectedRows;
};

/*
|--------------------------------------------------------------------------
| Delete Expired and Old Revoked Tokens
|--------------------------------------------------------------------------
| Cleanup job is method ko use karega.
*/

const deleteExpiredTokens = async ({
  revokedRetentionDays = 30
} = {}) => {
  const sql = `
    DELETE FROM refresh_tokens
    WHERE expires_at < NOW()
       OR (
         revoked_at IS NOT NULL
         AND revoked_at < DATE_SUB(
           NOW(),
           INTERVAL :revokedRetentionDays DAY
         )
       )
  `;

  const result = await database.query(sql, {
    revokedRetentionDays
  });

  return result.affectedRows;
};

/*
|--------------------------------------------------------------------------
| Delete All Tokens for Account
|--------------------------------------------------------------------------
| Account permanent delete ya security cleanup ke liye.
*/

const deleteAllByUser = async ({
  userType,
  userId
}) => {
  const sql = `
    DELETE FROM refresh_tokens
    WHERE user_type = :userType
      AND user_id = :userId
  `;

  const result = await database.query(sql, {
    userType,
    userId
  });

  return result.affectedRows;
};

module.exports = {
  create,
  findByTokenHash,
  findActiveByTokenHash,
  findActiveByUser,
  revokeByTokenHash,
  revokeById,
  revokeAllByUser,
  revokeOtherTokens,
  deleteExpiredTokens,
  deleteAllByUser
};