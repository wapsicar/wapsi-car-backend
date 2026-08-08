"use strict";
const { getDemoPassword } = require("../../../database/seeders/demoCredential");

describe("demo seed credentials", () => {
  const previousNodeEnv = process.env.NODE_ENV;
  afterEach(() => { process.env.NODE_ENV = previousNodeEnv; delete process.env.SEED_TEST_PASSWORD; });

  test("cannot be resolved in production", () => {
    process.env.NODE_ENV = "production";
    expect(() => getDemoPassword("SEED_TEST_PASSWORD", "Strong@12345")).toThrow("cannot be seeded in production");
  });

  test("validates an explicitly configured password", () => {
    process.env.NODE_ENV = "test";
    process.env.SEED_TEST_PASSWORD = "weak";
    expect(() => getDemoPassword("SEED_TEST_PASSWORD", "Strong@12345")).toThrow();
  });
});
