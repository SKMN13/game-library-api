import {
  userSchema,
  changePasswordSchema,
  resetPasswordSchema,
  deleteAccountSchema,
} from "../validations/userValidation";

describe("userSchema Validations", () => {
  it("should reject password exceeding 72 bytes", () => {
    const result = userSchema.safeParse({
      userName: "Test User",
      email: "test@example.com",
      password: "a".repeat(73),
    });
    expect(result.success).toBe(false);
  });
  it("should accept password with exactly 72 bytes", () => {
    const result = userSchema.safeParse({
      userName: "testuser",
      email: "test@example.com",
      password: "a".repeat(72),
    });

    expect(result.success).toBe(true);
  });
  it("should reject password exceeding 72 bytes with unicode characters", () => {
    const result = userSchema.safeParse({
      userName: "testuser",
      email: "test@example.com",
      password: "😀".repeat(19),
    });

    expect(result.success).toBe(false);
  });
});
describe("changePasswordSchema Validations", () => {
  it("should reject new password exceeding 72 bytes", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "oldPassword",
      newPassword: "a".repeat(73),
    });
    expect(result.success).toBe(false);
  });
  it("should accept new password with exactly 72 bytes", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "oldPassword",
      newPassword: "a".repeat(72),
    });

    expect(result.success).toBe(true);
  });
  it("should reject new password exceeding 72 bytes with unicode characters", () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: "oldPassword",
      newPassword: "😀".repeat(19),
    });

    expect(result.success).toBe(false);
  });
});
describe("resetPasswordSchema Validations", () => {
  it("should reject new password exceeding 72 bytes", () => {
    const result = resetPasswordSchema.safeParse({
      token: "valid-reset-token",
      newPassword: "a".repeat(73),
    });
    expect(result.success).toBe(false);
  });
  it("should accept new password with exactly 72 bytes", () => {
    const result = resetPasswordSchema.safeParse({
      token: "valid-reset-token",
      newPassword: "a".repeat(72),
    });

    expect(result.success).toBe(true);
  });
  it("should reject new password exceeding 72 bytes with unicode characters", () => {
    const result = resetPasswordSchema.safeParse({
      token: "valid-reset-token",
      newPassword: "😀".repeat(19),
    });

    expect(result.success).toBe(false);
  });
});

describe("deleteAccountSchema validations", () => {
  it("should accept valid password", () => {
    const result = deleteAccountSchema.safeParse({
      password: "mypassword123",
    });

    expect(result.success).toBe(true);
  });
  it("should reject empty password", () => {
    const result = deleteAccountSchema.safeParse({
      password: "",
    });
    expect(result.success).toBe(false);
  });
  it("should reject missing password", () => {
    const result = deleteAccountSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});
