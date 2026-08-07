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

  const trimmedValue = value.trim();

  if (trimmedValue.includes("@")) {
    return trimmedValue.toLowerCase();
  }

  return normalizeMobile(trimmedValue);
};

/*
|--------------------------------------------------------------------------
| Password Schemas
|--------------------------------------------------------------------------
*/

const loginPasswordSchema = z
  .string({
    required_error: "Password is required"
  })
  .min(1, "Password is required")
  .max(72, "Password must not exceed 72 characters");

const passwordSchema = z
  .string({
    required_error: "Password is required"
  })
  .min(8, "Password must be at least 8 characters long")
  .max(72, "Password must not exceed 72 characters")
  .regex(
    /[a-z]/,
    "Password must contain at least one lowercase letter"
  )
  .regex(
    /[A-Z]/,
    "Password must contain at least one uppercase letter"
  )
  .regex(
    /[0-9]/,
    "Password must contain at least one number"
  )
  .regex(
    /[^A-Za-z0-9]/,
    "Password must contain at least one special character"
  );

/*
|--------------------------------------------------------------------------
| Driver Login
|--------------------------------------------------------------------------
*/

const driverLoginSchema = z.object({
  body: z.object({
    identifier: z.preprocess(
      normalizeIdentifier,
      z
        .string({
          required_error: "Email or mobile number is required"
        })
        .min(3, "Email or mobile number is invalid")
        .max(190, "Email or mobile number is too long")
    ),

    password: loginPasswordSchema,

    device_name: z.preprocess(
      normalizeText,
      z
        .string()
        .max(190, "Device name must not exceed 190 characters")
        .optional()
        .nullable()
    )
  })
});

/*
|--------------------------------------------------------------------------
| Refresh Token
|--------------------------------------------------------------------------
*/

const driverRefreshTokenSchema = z.object({
  body: z.object({
    refresh_token: z
      .string({
        required_error: "Refresh token is required"
      })
      .min(20, "Refresh token is invalid")
  })
});

/*
|--------------------------------------------------------------------------
| Logout
|--------------------------------------------------------------------------
*/

const driverLogoutSchema = z.object({
  body: z.object({
    refresh_token: z
      .string({
        required_error: "Refresh token is required"
      })
      .min(20, "Refresh token is invalid")
  })
});

/*
|--------------------------------------------------------------------------
| Logout All Devices
|--------------------------------------------------------------------------
*/

const driverLogoutAllSchema = z.object({
  body: z.object({}).optional().default({})
});

/*
|--------------------------------------------------------------------------
| Change Password
|--------------------------------------------------------------------------
*/

const driverChangePasswordSchema = z
  .object({
    body: z.object({
      current_password: loginPasswordSchema,

      new_password: passwordSchema,

      confirm_password: z.string({
        required_error: "Password confirmation is required"
      }),

      logout_other_devices: z
        .boolean()
        .optional()
        .default(true)
    })
  })
  .superRefine((data, context) => {
    if (
      data.body.new_password !==
      data.body.confirm_password
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["body", "confirm_password"],
        message: "Password confirmation does not match"
      });
    }

    if (
      data.body.current_password ===
      data.body.new_password
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["body", "new_password"],
        message:
          "New password must be different from current password"
      });
    }
  });

/*
|--------------------------------------------------------------------------
| Driver Availability Status
|--------------------------------------------------------------------------
*/

const driverAvailabilityStatusSchema = z.object({
  body: z.object({
    availability_status: z.enum(
      ["available", "busy", "offline", "blocked"],
      {
        required_error: "Availability status is required",
        invalid_type_error: "Availability status is invalid"
      }
    )
  })
});

/*
|--------------------------------------------------------------------------
| Update Driver Profile
|--------------------------------------------------------------------------
*/

const updateDriverProfileSchema = z.object({
  body: z
    .object({
      full_name: z.preprocess(
        normalizeText,
        z
          .string()
          .min(2, "Full name must be at least 2 characters")
          .max(150, "Full name must not exceed 150 characters")
          .optional()
      ),

      father_name: z.preprocess(
        normalizeText,
        z
          .string()
          .min(2, "Father name must be at least 2 characters")
          .max(150, "Father name must not exceed 150 characters")
          .optional()
          .nullable()
      ),

      email: z.preprocess(
        normalizeEmail,
        z
          .string()
          .email("Email address is invalid")
          .max(190, "Email must not exceed 190 characters")
          .optional()
          .nullable()
      ),

      mobile: z.preprocess(
        normalizeMobile,
        z
          .string()
          .min(10, "Mobile number is invalid")
          .max(30, "Mobile number must not exceed 30 characters")
          .optional()
      ),

      address: z.preprocess(
        normalizeText,
        z
          .string()
          .max(500, "Address must not exceed 500 characters")
          .optional()
          .nullable()
      ),

      city_id: z.coerce
        .number()
        .int("City ID must be an integer")
        .positive("City ID must be greater than zero")
        .optional()
    })
    .refine(
      (body) => Object.keys(body).length > 0,
      {
        message: "At least one profile field is required"
      }
    )
});

/*
|--------------------------------------------------------------------------
| Driver ID Parameter
|--------------------------------------------------------------------------
*/

const driverIdParamSchema = z.object({
  params: z.object({
    id: z.coerce
      .number({
        required_error: "Driver ID is required"
      })
      .int("Driver ID must be an integer")
      .positive("Driver ID must be greater than zero")
  })
});

module.exports = {
  passwordSchema,
  driverLoginSchema,
  driverRefreshTokenSchema,
  driverLogoutSchema,
  driverLogoutAllSchema,
  driverChangePasswordSchema,
  driverAvailabilityStatusSchema,
  updateDriverProfileSchema,
  driverIdParamSchema
};