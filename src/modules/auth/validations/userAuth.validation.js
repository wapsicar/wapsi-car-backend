const { z } = require("zod");

/*
|--------------------------------------------------------------------------
| Helpers
|--------------------------------------------------------------------------
*/

const normalizeText = (value) => {
  if (typeof value !== "string") return value;

  return value.trim();
};

const normalizeEmail = (value) => {
  if (typeof value !== "string") return value;

  const normalized = value.trim().toLowerCase();

  return normalized === "" ? null : normalized;
};

const normalizeMobile = (value) => {
  if (typeof value !== "string") return value;

  return value
    .replace(/[\s()-]/g, "")
    .trim();
};

const normalizeIdentifier = (value) => {
  if (typeof value !== "string") return value;

  const normalized = value.trim();

  if (normalized.includes("@")) {
    return normalized.toLowerCase();
  }

  return normalizeMobile(normalized);
};

/*
|--------------------------------------------------------------------------
| Password Schemas
|--------------------------------------------------------------------------
*/

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password cannot exceed 72 characters")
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
  .string()
  .min(1, "Password is required")
  .max(72, "Password cannot exceed 72 characters");

/*
|--------------------------------------------------------------------------
| Register
|--------------------------------------------------------------------------
*/

const userRegisterSchema = z
  .object({
    body: z.object({
      full_name: z.preprocess(
        normalizeText,
        z
          .string()
          .min(2, "Full name must be at least 2 characters")
          .max(150, "Full name cannot exceed 150 characters")
      ),

      mobile: z.preprocess(
        normalizeMobile,
        z
          .string()
          .min(10, "Mobile number must be at least 10 characters")
          .max(20, "Mobile number cannot exceed 20 characters")
      ),

      email: z.preprocess(
        normalizeEmail,
        z
          .string()
          .email("Invalid email address")
          .optional()
          .nullable()
      ),

      password: passwordSchema,

      confirm_password: z
        .string()
        .min(1, "Password confirmation is required")
    })
  })
  .superRefine((data, ctx) => {
    if (
      data.body.password !==
      data.body.confirm_password
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [
          "body",
          "confirm_password"
        ],
        message: "Passwords do not match"
      });
    }
  });

/*
|--------------------------------------------------------------------------
| Login
|--------------------------------------------------------------------------
*/

const userLoginSchema = z.object({
  body: z.object({
    identifier: z.preprocess(
      normalizeIdentifier,
      z
        .string()
        .min(3, "Email or mobile number is required")
        .max(190, "Identifier cannot exceed 190 characters")
    ),

    password: loginPasswordSchema,

    device_name: z.preprocess(
      normalizeText,
      z
        .string()
        .max(190, "Device name cannot exceed 190 characters")
        .optional()
        .nullable()
    )
  })
});

/*
|--------------------------------------------------------------------------
| Send OTP
|--------------------------------------------------------------------------
*/

const userSendOtpSchema = z.object({
  body: z.object({
    mobile: z.preprocess(
      normalizeMobile,
      z
        .string()
        .min(10, "Mobile number must be at least 10 characters")
        .max(20, "Mobile number cannot exceed 20 characters")
    ),

    purpose: z.enum([
      "register",
      "login",
      "forgot_password",
      "mobile_verification"
    ])
  })
});

/*
|--------------------------------------------------------------------------
| Verify OTP
|--------------------------------------------------------------------------
*/

const userVerifyOtpSchema = z.object({
  body: z.object({
    mobile: z.preprocess(
      normalizeMobile,
      z
        .string()
        .min(10, "Mobile number must be at least 10 characters")
        .max(20, "Mobile number cannot exceed 20 characters")
    ),

    purpose: z.enum([
      "register",
      "login",
      "forgot_password",
      "mobile_verification"
    ]),

    code: z
      .string()
      .regex(
        /^\d{6}$/,
        "OTP code must contain exactly 6 digits"
      ),

    device_name: z.preprocess(
      normalizeText,
      z
        .string()
        .max(190, "Device name cannot exceed 190 characters")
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

const userRefreshTokenSchema = z.object({
  body: z.object({
    refresh_token: z
      .string()
      .min(20, "Valid refresh token is required"),

    device_name: z.preprocess(
      normalizeText,
      z
        .string()
        .max(190, "Device name cannot exceed 190 characters")
        .optional()
        .nullable()
    )
  })
});

/*
|--------------------------------------------------------------------------
| Logout Current Device
|--------------------------------------------------------------------------
*/

const userLogoutSchema = z.object({
  body: z.object({
    refresh_token: z
      .string()
      .min(20, "Valid refresh token is required")
  })
});

/*
|--------------------------------------------------------------------------
| Logout All Devices
|--------------------------------------------------------------------------
*/

const userLogoutAllSchema = z.object({
  body: z
    .object({})
    .optional()
    .default({})
});

/*
|--------------------------------------------------------------------------
| Change Password
|--------------------------------------------------------------------------
*/

const userChangePasswordSchema = z
  .object({
    body: z.object({
      current_password:
        loginPasswordSchema,

      new_password:
        passwordSchema,

      confirm_password: z
        .string()
        .min(
          1,
          "Password confirmation is required"
        ),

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
        path: [
          "body",
          "confirm_password"
        ],
        message: "Passwords do not match"
      });
    }

    if (
      data.body.current_password ===
      data.body.new_password
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [
          "body",
          "new_password"
        ],
        message:
          "New password must be different from current password"
      });
    }
  });

/*
|--------------------------------------------------------------------------
| Reset Password
|--------------------------------------------------------------------------
*/

const userResetPasswordSchema = z
  .object({
    body: z.object({
      mobile: z.preprocess(
        normalizeMobile,
        z
          .string()
          .min(10, "Mobile number must be at least 10 characters")
          .max(20, "Mobile number cannot exceed 20 characters")
      ),

      otp: z
        .string()
        .regex(
          /^\d{6}$/,
          "OTP code must contain exactly 6 digits"
        ),

      new_password:
        passwordSchema,

      confirm_password: z
        .string()
        .min(
          1,
          "Password confirmation is required"
        )
    })
  })
  .superRefine((data, ctx) => {
    if (
      data.body.new_password !==
      data.body.confirm_password
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [
          "body",
          "confirm_password"
        ],
        message: "Passwords do not match"
      });
    }
  });

/*
|--------------------------------------------------------------------------
| Update Profile
|--------------------------------------------------------------------------
*/

const updateProfileSchema = z.object({
  body: z.object({
    full_name: z.preprocess(
      normalizeText,
      z
        .string()
        .min(2, "Full name must be at least 2 characters")
        .max(150, "Full name cannot exceed 150 characters")
        .optional()
    ),

    email: z.preprocess(
      normalizeEmail,
      z
        .string()
        .email("Invalid email address")
        .optional()
        .nullable()
    ),

    profile_image_url: z
      .string()
      .url("Invalid profile image URL")
      .optional()
      .nullable()
  })
});

/*
|--------------------------------------------------------------------------
| Module Exports
|--------------------------------------------------------------------------
*/

module.exports = {
  passwordSchema,
  userRegisterSchema,
  userLoginSchema,
  userSendOtpSchema,
  userVerifyOtpSchema,
  userRefreshTokenSchema,
  userLogoutSchema,
  userLogoutAllSchema,
  userChangePasswordSchema,
  userResetPasswordSchema,
  updateProfileSchema
};