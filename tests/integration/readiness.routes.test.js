"use strict";
const express = require("express");
const request = require("supertest");

const mockQuery = jest.fn();
const mockPing = jest.fn();
const mockRedis = { status: "ready", ping: mockPing };
jest.mock("../../src/config/database", () => ({ getPool: () => ({ query: mockQuery }) }));
jest.mock("../../src/config/redis", () => ({ getRedisClient: () => mockRedis }));
const routes = require("../../src/routes");
const app = express().use("/api/v1", routes);

describe("readiness route", () => {
  beforeEach(() => { mockQuery.mockResolvedValue([[{ ok: 1 }]]); mockPing.mockResolvedValue("PONG"); mockRedis.status = "ready"; });

  test("reports ready only when MySQL and Redis respond", async () => {
    const response = await request(app).get("/api/v1/ready");
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe("ready");
  });

  test("returns 503 without exposing dependency errors", async () => {
    mockQuery.mockRejectedValue(new Error("password leaked in driver error"));
    const response = await request(app).get("/api/v1/ready");
    expect(response.status).toBe(503);
    expect(response.body.error_code).toBe("SERVICE_NOT_READY");
    expect(JSON.stringify(response.body)).not.toContain("password leaked");
  });
});
