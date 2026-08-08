"use strict";
const { spawn } = require("child_process");

const port = Number(process.env.SMOKE_PORT || 5099);
const baseUrl = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ["server.js"], {
  cwd: require("path").resolve(__dirname, ".."),
  env: { ...process.env, NODE_ENV: "development", PORT: String(port) },
  stdio: ["ignore", "pipe", "pipe"]
});
let output = "";
child.stdout.on("data", (chunk) => { output += chunk; });
child.stderr.on("data", (chunk) => { output += chunk; });

const delay = (milliseconds) => new Promise((resolve) => { setTimeout(resolve, milliseconds); });
const waitForEndpoint = async (path, attempts = 40) => {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`Server exited before ${path} became ready\n${output}`);
    try {
      const response = await fetch(`${baseUrl}${path}`);
      if (response.ok) return response.json();
    } catch { /* startup in progress */ }
    await delay(250);
  }
  throw new Error(`Timed out waiting for ${path}\n${output}`);
};

const run = async () => {
  try {
    const health = await waitForEndpoint("/api/v1/health");
    const readiness = await waitForEndpoint("/api/v1/ready");
    if (health.data?.status !== "healthy" || readiness.data?.status !== "ready") throw new Error("Unexpected health response");
    child.kill("SIGTERM");
    const exitCode = await Promise.race([
      new Promise((resolve) => { child.once("exit", resolve); }),
      delay(15000).then(() => { throw new Error("Server did not stop after SIGTERM"); })
    ]);
    if (exitCode !== 0) throw new Error(`Server exited with code ${exitCode}\n${output}`);
    console.log("Runtime smoke verified liveness, readiness, and graceful shutdown");
  } finally {
    if (child.exitCode === null) child.kill();
  }
};

run().catch((error) => { console.error(error.message); process.exitCode = 1; });
