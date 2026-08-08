"use strict";

module.exports = {
  apps: [
    {
      name: "wapsicar-api",
      script: "server.js",
      cwd: __dirname,
      exec_mode: "cluster",
      instances: process.env.WEB_CONCURRENCY || "max",
      env: { NODE_ENV: "production" },
      listen_timeout: 15000,
      kill_timeout: 15000,
      shutdown_with_message: true,
      max_memory_restart: process.env.API_MAX_MEMORY || "750M",
      exp_backoff_restart_delay: 100,
      max_restarts: 10,
      min_uptime: "10s",
      merge_logs: true,
      time: true
    },
    {
      name: "wapsicar-worker",
      script: "src/workers/index.js",
      cwd: __dirname,
      exec_mode: "fork",
      instances: 1,
      env: { NODE_ENV: "production" },
      kill_timeout: 30000,
      max_memory_restart: process.env.WORKER_MAX_MEMORY || "1G",
      exp_backoff_restart_delay: 100,
      max_restarts: 10,
      min_uptime: "10s",
      merge_logs: true,
      time: true
    }
  ]
};
