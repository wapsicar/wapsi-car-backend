const { normalizeInterval } = require("../../../src/queues/maintenance.queue"); describe("maintenance queue", () => { test("normalizes valid intervals", () => expect(normalizeInterval("60000", 1)).toBe(60000));
  test.each([0, 59999, 604800001, "invalid"])("rejects unsafe interval %s", (value) => expect(() => normalizeInterval(value, 60000)).toThrow(RangeError)); });
