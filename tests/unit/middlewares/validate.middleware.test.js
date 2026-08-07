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

  test("optional validation skips an empty body", async () => {
    const { req, next } = await invoke(optionalValidate(schema));

    expect(next).toHaveBeenCalledWith();
    expect(req.validated).toBeUndefined();
  });
});
