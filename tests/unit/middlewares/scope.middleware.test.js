const adminScope = require("../../../src/middlewares/adminScope.middleware");
const vendorScope = require("../../../src/middlewares/vendorScope.middleware");
const userScope = require("../../../src/middlewares/userScope.middleware");

const invoke = (middleware, auth) => {
  const req = { auth };
  const next = jest.fn();

  middleware(req, {}, next);

  return { req, next };
};

describe("account scope middleware", () => {
  test.each([adminScope, vendorScope, userScope])(
    "rejects missing authentication",
    (middleware) => {
      const { next } = invoke(middleware, null);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({
        statusCode: 401,
        errorCode: "UNAUTHORIZED"
      }));
    }
  );

  test("creates an immutable administrator scope", () => {
    const { req, next } = invoke(adminScope, {
      id: 7,
      accountType: "admin"
    });

    expect(next).toHaveBeenCalledWith();
    expect(req.adminId).toBe(7);
    expect(req.scope).toEqual({
      accountType: "admin",
      accountId: 7,
      adminId: 7
    });
    expect(Object.isFrozen(req.scope)).toBe(true);
  });

  test("derives vendor scope from a vendor account", () => {
    const { req, next } = invoke(vendorScope, {
      id: 12,
      accountType: "vendor"
    });

    expect(next).toHaveBeenCalledWith();
    expect(req.vendorId).toBe(12);
    expect(req.scope.vendorId).toBe(12);
  });

  test("derives vendor scope from a driver's signed vendor claim", () => {
    const { req, next } = invoke(vendorScope, {
      id: 21,
      accountType: "driver",
      vendorId: 12
    });

    expect(next).toHaveBeenCalledWith();
    expect(req.scope).toEqual({
      accountType: "driver",
      accountId: 21,
      vendorId: 12
    });
  });

  test("rejects a driver token without vendor scope", () => {
    const { next } = invoke(vendorScope, {
      id: 21,
      accountType: "driver",
      vendorId: null
    });

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 403,
      errorCode: "VENDOR_SCOPE_REQUIRED"
    }));
  });

  test("creates user scope only for user accounts", () => {
    const accepted = invoke(userScope, { id: 33, accountType: "user" });
    const rejected = invoke(userScope, { id: 7, accountType: "admin" });

    expect(accepted.req.userId).toBe(33);
    expect(accepted.next).toHaveBeenCalledWith();
    expect(rejected.next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 403,
      errorCode: "USER_SCOPE_REQUIRED"
    }));
  });
});
