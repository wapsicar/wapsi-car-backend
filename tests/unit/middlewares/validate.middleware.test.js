const { z } = require("zod");
const {
  validate,
  optionalValidate
} = require("../../../src/middlewares/validate.middleware");

const invoke = async (middleware, request = {}) => {
  const req = {
    body: {},
    params: {},
    query: {},
    headers: {},
    ...request
  };
  const next = jest.fn();

  await middleware(req, {}, next);

  return { req, next };
};

describe("validation middleware", () => {
  const schema = z.object({
    body: z.object({
      email: z.string().trim().toLowerCase().email()
    }),
    params: z.object({}).default({}),
    query: z.object({}).default({}),
    headers: z.record(z.string(), z.unknown()).optional()
  });

  test("writes parsed values to the request and retains validated data", async () => {
    const { req, next } = await invoke(validate(schema), {
      body: { email: "  USER@EXAMPLE.COM " }
    });

    expect(next).toHaveBeenCalledWith();
    expect(req.body).toEqual({ email: "user@example.com" });
    expect(req.validated.body).toEqual(req.body);
  });

  test("passes Zod validation errors to the error pipeline", async () => {
    const { next } = await invoke(validate(schema), {
      body: { email: "invalid" }
    });

    expect(next).toHaveBeenCalledWith(expect.any(z.ZodError));
  });

  test("normalizes an Express 5 getter-backed query", async () => {
    const querySchema = z.object({
      query: z.object({ page: z.coerce.number().int().positive() })
    });
    const request = { body: {}, params: {}, headers: {} };
    Object.defineProperty(request, "query", {
      configurable: true,
      get: () => ({ page: "2" })
    });
    const next = jest.fn();

    await validate(querySchema)(request, {}, next);

    expect(next).toHaveBeenCalledWith();
    expect(request.query).toEqual({ page: 2 });
    expect(Object.getOwnPropertyDescriptor(request, "query").writable).toBe(true);
  });

  test("does not erase request sections omitted by the schema", async () => {
    const bodyOnlySchema = z.object({ body: z.object({ enabled: z.boolean() }) });
    const params = { existing: "value" };
    const { req } = await invoke(validate(bodyOnlySchema), {
      body: { enabled: true }, params
    });

    expect(req.params).toBe(params);
  });

  test("optional validation skips an empty body", async () => {
    const { req, next } = await invoke(optionalValidate(schema));

    expect(next).toHaveBeenCalledWith();
    expect(req.validated).toBeUndefined();
  });
});
