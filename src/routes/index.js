"use strict";

const express = require(
  "express"
);
const database = require("../config/database");
const { getRedisClient } = require("../config/redis");

const adminRoutes = require(
  "./admin.routes"
);

const vendorRoutes = require(
  "./vendor.routes"
);

const driverRoutes = require(
  "./driver.routes"
);

const userRoutes = require(
  "./user.routes"
);

const publicRoutes = require(
  "./public.routes"
);

const router =
  express.Router();

/*
|--------------------------------------------------------------------------
| API Root
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  (
    req,
    res
  ) => {
    return res.status(
      200
    ).json({
      success: true,

      message:
        "Wapsi Car API is running",

      data: {
        service:
          "Wapsi Car Multi-Vendor Backend",

        version:
          "1.0.0",

        environment:
          process.env.NODE_ENV ||
          "development",

        timestamp:
          new Date()
            .toISOString()
      },

      meta:
        null
    });
  }
);

/*
|--------------------------------------------------------------------------
| Health Check
|--------------------------------------------------------------------------
*/

router.get(
  "/health",
  (
    req,
    res
  ) => {
    return res.status(
      200
    ).json({
      success: true,

      message:
        "Backend service is healthy",

      data: {
        status:
          "healthy",

        uptime_seconds:
          Math.floor(
            process.uptime()
          ),

        timestamp:
          new Date()
            .toISOString()
      },

      meta:
        null
    });
  }
);

/*
|--------------------------------------------------------------------------
| Account Routes
|--------------------------------------------------------------------------
*/

router.use(
  "/",
  publicRoutes
);

router.get("/ready", async (req, res) => {
  try {
    await database.getPool().query("SELECT 1");
    const redis = getRedisClient();
    if (redis.status !== "ready" || await redis.ping() !== "PONG") throw new Error("Redis is not ready");
    return res.status(200).json({ success: true, message: "Backend dependencies are ready", data: { status: "ready", timestamp: new Date().toISOString() }, meta: null });
  } catch {
    return res.status(503).json({ success: false, message: "Backend dependencies are not ready", error_code: "SERVICE_NOT_READY", errors: null });
  }
});

router.use(
  "/admin",
  adminRoutes
);

router.use(
  "/vendor",
  vendorRoutes
);

router.use(
  "/driver",
  driverRoutes
);

router.use(
  "/user",
  userRoutes
);

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports =
  router;
