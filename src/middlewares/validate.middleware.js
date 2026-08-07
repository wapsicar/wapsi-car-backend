const { ZodError } = require("zod");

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

      req.body = validatedData.body || {};
      req.params = validatedData.params || {};
      req.query = validatedData.query || {};
      req.headers = req.headers;
      req.validated = validatedData;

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

      req.body = validatedData.body || {};
      req.params = validatedData.params || {};
      req.query = validatedData.query || {};
      req.validated = validatedData;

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

      req.params = validated.params || {};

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

      req.query = validated.query || {};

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

      req.body = validated.body || {};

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

  validateBody

};