import { z } from "zod";
const passwordSchema = z
  .string()
  .min(8, "password must be atleast 8 chracters")
  .refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72,
    "Password must not exceed 72 bytes",
  );

export const userSchema = z
  .object({
    userName: z.string().trim().min(2, "userName must be atleast 2 characters"),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email("Invalid email address")),
    password: passwordSchema,
  })
  .strict();
export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email("Invalid email address")),
    password: z.string().min(1, "password is required"),
  })
  .strict();
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "CurrentPassword is required"),
    newPassword: passwordSchema,
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email("Invalid email address")),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(1, "Reset token is required"),
    newPassword: passwordSchema,
  })
  .strict();

export const updateMyProfileSchema = z
  .object({
    userName: z
      .string()
      .trim()
      .min(2, "User Name must be at least 2 characters"),
  })
  .strict();

export const deleteAccountSchema = z
  .object({
    password: z.string().min(1, "password is required"),
  })
  .strict();

export const updateEmailSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email("Invalid email address")),
  })
  .strict();

export const verifyEmailUpdateSchema = z
  .object({
    token: z.string().trim().min(1, "verification token is required"),
  })
  .strict();
