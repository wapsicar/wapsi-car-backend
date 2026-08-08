const { ZodError } = require("zod");

const applyValidatedData = (req, validatedData) => {
  for (const key of ["body", "params", "query", "headers", "files", "file"]) {
    if (validatedData[key] === undefined) {
      continue;
    }

    if (key === "query") {
      Object.defineProperty(req, key, {
        value: validatedData[key],
        configurable: true,
        enumerable: true,
        writable: true
      });
    } else {
      req[key] = validatedData[key];
    }
  }

  req.validated = validatedData;
};

const validate = (schema) => {
  if (!schema) {
    throw new Error("Validation schema is required.");
  }

  return async (req, res, next) => {
    try {
      const validatedData = await schema.parseAsync({
        body: req.body,
        params: req.params,
        query: req.query,
        headers: req.headers,
        files: req.files,
        file: req.file
      });

      applyValidatedData(req, validatedData);

      return next();

    } catch (error) {

      if (error instanceof ZodError) {
        return next(error);
      }

      return next(error);

    }
  };
};

/*
|--------------------------------------------------------------------------
| Optional Validation
|--------------------------------------------------------------------------
| Agar body empty ho to validation skip karega.
| Agar body aaye to validate karega.
*/

const optionalValidate = (schema) => {

  if (!schema) {
    throw new Error("Validation schema is required.");
  }

  return async (req, res, next) => {

    try {

      const hasBody =
        req.body &&
        Object.keys(req.body).length > 0;

      if (!hasBody) {
        return next();
      }

      const validatedData =
        await schema.parseAsync({
          body: req.body,
          params: req.params,
          query: req.query,
          headers: req.headers,
          files: req.files,
          file: req.file
        });

      applyValidatedData(req, validatedData);

      return next();

    } catch (error) {

      if (error instanceof ZodError) {
        return next(error);
      }

      return next(error);

    }

  };

};

/*
|--------------------------------------------------------------------------
| Validate Params Only
|--------------------------------------------------------------------------
*/

const validateParams = (schema) => {

  return async (req, res, next) => {

    try {

      const validated =
        await schema.parseAsync({
          params: req.params
        });

      applyValidatedData(req, validated);

      next();

    } catch (error) {

      next(error);

    }

  };

};

/*
|--------------------------------------------------------------------------
| Validate Query Only
|--------------------------------------------------------------------------
*/

const validateQuery = (schema) => {

  return async (req, res, next) => {

    try {

      const validated =
        await schema.parseAsync({
          query: req.query
        });

      applyValidatedData(req, validated);

      next();

    } catch (error) {

      next(error);

    }

  };

};

/*
|--------------------------------------------------------------------------
| Validate Body Only
|--------------------------------------------------------------------------
*/

const validateBody = (schema) => {

  return async (req, res, next) => {

    try {

      const validated =
        await schema.parseAsync({
          body: req.body
        });

      applyValidatedData(req, validated);

      next();

    } catch (error) {

      next(error);

    }

  };

};

module.exports = {

  validate,

  optionalValidate,

  validateParams,

  validateQuery,

  validateBody,

  applyValidatedData

};
