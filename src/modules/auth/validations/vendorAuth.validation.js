const { z } = require("zod");

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

const normalizeText = (value) => {
  if (typeof value !== "string") {
    return value;
  }

  return value.trim();
};

const normalizeEmail = (value) => {
  if (typeof value !== "string") {
    return value;
  }

  return value.trim().toLowerCase();
};

const normalizeMobile = (value) => {
  if (typeof value !== "string") {
    return value;
  }

  return value.replace(/[\s()-]/g, "").trim();
};

const normalizeIdentifier = (value) => {
  if (typeof value !== "string") {
    return value;
  }

  const trimmed = value.trim();

  if (trimmed.includes("@")) {
    return trimmed.toLowerCase();
  }

  return normalizeMobile(trimmed);
};

/*
|--------------------------------------------------------------------------
| Password
|--------------------------------------------------------------------------
*/

const passwordSchema = z
  .string()
  .min(8)
  .max(72);

const loginPasswordSchema = z
  .string()
  .min(1)
  .max(72);

/*
|--------------------------------------------------------------------------
| Vendor Login
|--------------------------------------------------------------------------
*/

const vendorLoginSchema = z.object({
  body: z.object({
    identifier: z.preprocess(
      normalizeIdentifier,
      z.string().min(3).max(190)
    ),

    password: loginPasswordSchema,

    device_name: z.preprocess(
      normalizeText,
      z.string().max(190).optional().nullable()
    )
  })
});

/*
|--------------------------------------------------------------------------
| Refresh Token
|--------------------------------------------------------------------------
*/

const vendorRefreshTokenSchema = z.object({
  body: z.object({
    refresh_token: z.string().min(20)
  })
});

/*
|--------------------------------------------------------------------------
| Logout
|--------------------------------------------------------------------------
*/

const vendorLogoutSchema = z.object({
  body: z.object({
    refresh_token: z.string().min(20)
  })
});

/*
|--------------------------------------------------------------------------
| Logout All
|--------------------------------------------------------------------------
*/

const vendorLogoutAllSchema = z.object({
  body: z.object({}).optional().default({})
});

/*
|--------------------------------------------------------------------------
| Change Password
|--------------------------------------------------------------------------
*/

const vendorChangePasswordSchema = z
  .object({
    body: z.object({

      current_password: loginPasswordSchema,

      new_password: passwordSchema,

      confirm_password: z.string(),

      logout_other_devices: z
        .boolean()
        .optional()
        .default(true)

    })
  })
  .superRefine((data, ctx) => {

    if (
      data.body.new_password !==
      data.body.confirm_password
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["body","confirm_password"],
        message: "Passwords do not match"
      });
    }

  });

/*
|--------------------------------------------------------------------------
| Update Profile
|--------------------------------------------------------------------------
*/

const updateVendorProfileSchema = z.object({
  body: z.object({

    vendor_name: z.preprocess(
      normalizeText,
      z.string().min(2).max(150).optional()
    ),

    owner_name: z.preprocess(
      normalizeText,
      z.string().min(2).max(150).optional()
    ),

    email: z.preprocess(
      normalizeEmail,
      z.string().email().optional()
    ),

    mobile: z.preprocess(
      normalizeMobile,
      z.string().min(10).max(30).optional()
    ),

    alternate_mobile: z.preprocess(
      normalizeMobile,
      z.string().min(10).max(30).optional().nullable()
    ),

    address: z.preprocess(
      normalizeText,
      z.string().max(500).optional()
    )

  })
});

/*
|--------------------------------------------------------------------------
| Vendor ID Param
|--------------------------------------------------------------------------
*/

const vendorIdParamSchema = z.object({
  params: z.object({
    id: z.coerce.number().int().positive()
  })
});

module.exports = {

  vendorLoginSchema,

  vendorRefreshTokenSchema,

  vendorLogoutSchema,

  vendorLogoutAllSchema,

  vendorChangePasswordSchema,

  updateVendorProfileSchema,

  vendorIdParamSchema

};