const { z } = require("zod");

/*
|--------------------------------------------------------------------------
| Shared Helpers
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
| Password Rules
|--------------------------------------------------------------------------
*/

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

const loginPasswordSchema = z
  .string({
    required_error: "Password is required"
  })
  .min(1, "Password is required")
  .max(72, "Password must not exceed 72 characters");

/*
|--------------------------------------------------------------------------
| Admin Login
|--------------------------------------------------------------------------
*/

const adminLoginSchema = z.object({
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

const adminRefreshTokenSchema = z.object({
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
| Logout Current Device
|--------------------------------------------------------------------------
*/

const adminLogoutSchema = z.object({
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

const adminLogoutAllSchema = z.object({
  body: z.object({}).optional().default({})
});

/*
|--------------------------------------------------------------------------
| Forgot Password
|--------------------------------------------------------------------------
*/

const adminForgotPasswordSchema = z.object({
  body: z.object({
    identifier: z.preprocess(
      normalizeIdentifier,
      z
        .string({
          required_error: "Email or mobile number is required"
        })
        .min(3, "Email or mobile number is invalid")
        .max(190, "Email or mobile number is too long")
    )
  })
});

/*
|--------------------------------------------------------------------------
| Reset Password
|--------------------------------------------------------------------------
*/

const adminResetPasswordSchema = z
  .object({
    body: z.object({
      reset_token: z
        .string({
          required_error: "Reset token is required"
        })
        .min(20, "Reset token is invalid"),

      password: passwordSchema,

      confirm_password: z.string({
        required_error: "Password confirmation is required"
      })
    })
  })
  .superRefine((data, context) => {
    if (
      data.body.password !==
      data.body.confirm_password
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["body", "confirm_password"],
        message: "Password confirmation does not match"
      });
    }
  });

/*
|--------------------------------------------------------------------------
| Change Password
|--------------------------------------------------------------------------
*/

const adminChangePasswordSchema = z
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
| Admin Account Creation
|--------------------------------------------------------------------------
| Master admin doosre admin accounts create karne ke liye use karega.
*/

const createAdminSchema = z.object({
  body: z.object({
    name: z.preprocess(
      normalizeText,
      z
        .string({
          required_error: "Admin name is required"
        })
        .min(2, "Admin name must be at least 2 characters")
        .max(150, "Admin name must not exceed 150 characters")
    ),

    email: z.preprocess(
      normalizeEmail,
      z
        .string({
          required_error: "Email is required"
        })
        .email("Email address is invalid")
        .max(190, "Email must not exceed 190 characters")
    ),

    mobile: z.preprocess(
      normalizeMobile,
      z
        .string()
        .min(10, "Mobile number is invalid")
        .max(30, "Mobile number must not exceed 30 characters")
        .optional()
        .nullable()
    ),

    password: passwordSchema,

    role_id: z.coerce
      .number({
        required_error: "Role ID is required"
      })
      .int("Role ID must be an integer")
      .positive("Role ID must be greater than zero"),

    status: z
      .enum(["active", "blocked", "inactive"])
      .optional()
      .default("active")
  })
});

/*
|--------------------------------------------------------------------------
| Update Admin Profile
|--------------------------------------------------------------------------
*/

const updateAdminProfileSchema = z.object({
  body: z
    .object({
      name: z.preprocess(
        normalizeText,
        z
          .string()
          .min(2, "Admin name must be at least 2 characters")
          .max(150, "Admin name must not exceed 150 characters")
          .optional()
      ),

      email: z.preprocess(
        normalizeEmail,
        z
          .string()
          .email("Email address is invalid")
          .max(190, "Email must not exceed 190 characters")
          .optional()
      ),

      mobile: z.preprocess(
        normalizeMobile,
        z
          .string()
          .min(10, "Mobile number is invalid")
          .max(30, "Mobile number must not exceed 30 characters")
          .optional()
          .nullable()
      )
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
| Admin ID Parameter
|--------------------------------------------------------------------------
*/

const adminIdParamSchema = z.object({
  params: z.object({
    id: z.coerce
      .number({
        required_error: "Admin ID is required"
      })
      .int("Admin ID must be an integer")
      .positive("Admin ID must be greater than zero")
  })
});

/*
|--------------------------------------------------------------------------
| Update Admin Status
|--------------------------------------------------------------------------
*/

const updateAdminStatusSchema = z.object({
  params: z.object({
    id: z.coerce
      .number()
      .int("Admin ID must be an integer")
      .positive("Admin ID must be greater than zero")
  }),

  body: z.object({
    status: z.enum(
      ["active", "blocked", "inactive"],
      {
        required_error: "Admin status is required",
        invalid_type_error: "Admin status is invalid"
      }
    )
  })
});

/*
|--------------------------------------------------------------------------
| Update Admin Role
|--------------------------------------------------------------------------
*/

const updateAdminRoleSchema = z.object({
  params: z.object({
    id: z.coerce
      .number()
      .int("Admin ID must be an integer")
      .positive("Admin ID must be greater than zero")
  }),

  body: z.object({
    role_id: z.coerce
      .number({
        required_error: "Role ID is required"
      })
      .int("Role ID must be an integer")
      .positive("Role ID must be greater than zero")
  })
});

module.exports = {
  passwordSchema,
  adminLoginSchema,
  adminRefreshTokenSchema,
  adminLogoutSchema,
  adminLogoutAllSchema,
  adminForgotPasswordSchema,
  adminResetPasswordSchema,
  adminChangePasswordSchema,
  createAdminSchema,
  updateAdminProfileSchema,
  adminIdParamSchema,
  updateAdminStatusSchema,
  updateAdminRoleSchema
};