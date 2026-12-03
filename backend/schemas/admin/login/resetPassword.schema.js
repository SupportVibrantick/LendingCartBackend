const { z } = require("zod");

const adminPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(
    /[^A-Za-z0-9]/,
    "Password must contain at least one special character",
  );

const adminForgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address"),
});

const adminResetPasswordSchema = z.object({
  token: z.string().trim().min(1, "Reset token is required"),
  password: adminPasswordSchema,
});

module.exports = {
  adminForgotPasswordSchema,
  adminResetPasswordSchema,
  adminPasswordSchema,
};
