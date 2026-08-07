const calculateCommission = require("../../../src/utils/calculateCommission");
const generateBookingNumber = require("../../../src/utils/generateBookingNumber");
const {
  normalizePagination,
  buildPaginationMeta
} = require("../../../src/utils/pagination");
const {
  safeJsonParse,
  safeJsonStringify
} = require("../../../src/utils/safeJson");
const {
  sanitizeString,
  sanitizeValue
} = require("../../../src/utils/sanitize");
const {
  toMysqlDateTime,
  addSeconds,
  isExpired
} = require("../../../src/utils/dateTime");

describe("shared utilities", () => {
  test("normalizes and caps pagination input", () => {
    expect(normalizePagination({ page: "2", limit: "500" })).toEqual({
      page: 2,
      limit: 100,
      offset: 100
    });
    expect(buildPaginationMeta({ page: 2, limit: 20, total: 41 })).toEqual({
      page: 2,
      limit: 20,
      total: 41,
      totalPages: 3
    });
  });

  test("parses JSON safely and serializes bigint/circular values", () => {
    expect(safeJsonParse('{"ok":true}')).toEqual({ ok: true });
    expect(safeJsonParse("invalid", {})).toEqual({});

    const value = { id: 12n };
    value.self = value;
    expect(safeJsonStringify(value)).toBe(
      '{"id":"12","self":"[Circular]"}'
    );

    const shared = { active: true };
    expect(safeJsonStringify({ first: shared, second: shared })).toBe(
      '{"first":{"active":true},"second":{"active":true}}'
    );
    expect(safeJsonStringify(undefined, "fallback")).toBe("fallback");
  });

  test("removes markup and prototype-pollution keys recursively", () => {
    expect(sanitizeString(" <b>Hello</b> <script>x()</script> ")).toBe("Hello");
    const unsafe = JSON.parse(
      '{"name":"<i>Ada</i>","nested":{"__proto__":{"admin":true}}}'
    );
    expect(sanitizeValue(unsafe)).toEqual({ name: "Ada", nested: {} });
  });

  test("formats UTC database timestamps and handles expiry boundaries", () => {
    const start = new Date("2026-01-02T03:04:05.000Z");
    expect(toMysqlDateTime(start)).toBe("2026-01-02 03:04:05");
    expect(addSeconds(start, 30).toISOString()).toBe("2026-01-02T03:04:35.000Z");
    expect(isExpired(start, start)).toBe(true);
  });

  test("calculates bounded percentage and fixed commissions", () => {
    expect(calculateCommission({ amount: 999.99, value: 10 })).toEqual({
      amount: 999.99,
      commission: 100,
      netAmount: 899.99,
      type: "percentage",
      value: 10
    });
    expect(calculateCommission({ amount: 50, type: "fixed", value: 70 }).commission)
      .toBe(50);
  });

  test("generates deterministic, prefixed booking numbers", () => {
    expect(generateBookingNumber("city_to_city", {
      date: new Date("2026-08-07T23:59:00.000Z"),
      randomNumber: 12345
    })).toBe("CT-260807-12345");
  });
});
