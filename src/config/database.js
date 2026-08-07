const mysql = require("mysql2/promise");
const environment = require("./environment");

let pool;

const createPool = () => {
  return mysql.createPool({
    host: environment.database.host,
    port: environment.database.port,
    user: environment.database.user,
    password: environment.database.password,
    database: environment.database.name,

    waitForConnections: environment.database.waitForConnections,
    connectionLimit: environment.database.connectionLimit,
    queueLimit: environment.database.queueLimit,
    connectTimeout: environment.database.connectTimeout,

    charset: "utf8mb4",
    timezone: "Z",

    multipleStatements: false,

    namedPlaceholders: true,

    supportBigNumbers: true,
    bigNumberStrings: true,

    decimalNumbers: true,

    enableKeepAlive: true,
    keepAliveInitialDelay: 10000
  });
};

const getPool = () => {
  if (!pool) {
    pool = createPool();
  }

  return pool;
};

const testConnection = async () => {
  try {
    const connection = await getPool().getConnection();

    const [rows] = await connection.query("SELECT NOW() AS server_time");

    console.log("======================================");
    console.log("✅ MySQL Connected Successfully");
    console.log("Database :", environment.database.name);
    console.log("Host     :", environment.database.host);
    console.log("Server   :", rows[0].server_time);
    console.log("======================================");

    connection.release();

    return true;

  } catch (error) {

    console.error("======================================");
    console.error("❌ Database Connection Failed");
    console.error(error.message);
    console.error("======================================");

    throw error;
  }
};

const query = async (sql, params = {}) => {
  const [rows] = await getPool().execute(sql, params);
  return rows;
};

const transaction = async (callback) => {

  const connection = await getPool().getConnection();

  try {

    await connection.beginTransaction();

    const result = await callback(connection);

    await connection.commit();

    return result;

  } catch (error) {

    await connection.rollback();

    throw error;

  } finally {

    connection.release();

  }

};

const closePool = async () => {

  if (pool) {

    await pool.end();

    console.log("Database Pool Closed");

  }

};

module.exports = {

  getPool,

  query,

  transaction,

  testConnection,

  closePool

};