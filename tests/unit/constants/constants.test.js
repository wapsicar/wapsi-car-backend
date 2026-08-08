const { ERROR_CODES, isErrorCode } = require("../../../src/constants/errorCodes.constants");
const { NOTIFICATION_TYPES, NOTIFICATION_TYPE_VALUES } = require("../../../src/constants/notification.constants");
const { PERMISSION_MODULES, PERMISSION_ACTIONS, buildPermission } = require("../../../src/constants/permissions.constants");
describe("shared constants", () => { test("exports immutable error-code values", () => { expect(isErrorCode(ERROR_CODES.TOKEN_REQUIRED)).toBe(true); expect(Object.isFrozen(ERROR_CODES)).toBe(true); });
  test("keeps notification types unique", () => expect(new Set(NOTIFICATION_TYPE_VALUES).size).toBe(NOTIFICATION_TYPE_VALUES.length));
  test("builds validated permission keys", () => { expect(buildPermission(PERMISSION_MODULES.VENDORS, PERMISSION_ACTIONS.APPROVE)).toBe("vendors.approve"); expect(() => buildPermission("unknown", "view")).toThrow(TypeError); }); });
