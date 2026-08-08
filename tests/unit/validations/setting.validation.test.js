const schema = require("../../../src/modules/settings/validations/setting.validation"); describe("setting validation", () => {
  test("accepts a typed public number", () => { const result = schema.createSchema.parse({ body: { setting_key: "booking.max_stops", setting_value: 4, setting_type: "number", is_public: true } }); expect(result.body.setting_value).toBe(4); });
  test("rejects values inconsistent with their declared type", () => { expect(() => schema.createSchema.parse({ body: { setting_key: "booking.max_stops", setting_value: "four", setting_type: "number" } })).toThrow(); }); });
