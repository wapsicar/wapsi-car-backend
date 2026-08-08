"use strict";
const { spawnSync } = require("child_process");
const path = require("path");

const run = (overrides) => spawnSync(process.execPath, ["-e", "require('./src/config/environment')"], {
  cwd: path.resolve(__dirname, "../../.."), encoding: "utf8",
  env: { ...process.env, NODE_ENV: "production", JWT_SECRET: "a".repeat(40), REFRESH_TOKEN_SECRET: "b".repeat(40), CORS_ORIGINS: "https://app.wapsicar.com", SOCKET_CORS_ORIGIN: "https://app.wapsicar.com", SMS_API_URL: "https://sms.example.com/messages", SMS_API_KEY: "test-key", SMS_SENDER_ID: "WapsiCar", ...overrides }
});

describe("production environment security", () => {
  test("accepts distinct strong secrets and explicit origins", () => expect(run({}).status).toBe(0));
  test.each([
    [{ JWT_SECRET: "short" }, "JWT secrets"],
    [{ REFRESH_TOKEN_SECRET: "a".repeat(40) }, "must be different"],
    [{ CORS_ORIGINS: "*" }, "Wildcard"],
    [{ SOCKET_CORS_ORIGIN: "*" }, "Wildcard"]
  ])("rejects unsafe configuration", (overrides, message) => {
    const result = run(overrides);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(message);
  });
  test("rejects a production deployment without SMS delivery", () => {
    const result = run({ SMS_API_KEY: "" });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("SMS_API_URL");
  });
});
