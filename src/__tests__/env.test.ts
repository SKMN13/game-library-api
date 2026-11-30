import { validateEnv } from "../config/env";

describe("validateEnv", () => {
  it("should not throw when all required secrets are valid", () => {
    process.env.JWT_SECRET = "a".repeat(64);
    process.env.JWT_REFRESH_SECRET = "b".repeat(64);

    expect(() => validateEnv()).not.toThrow();
  });
  it("should throw when JWT_SECRET is missing", () => {
    delete process.env.JWT_SECRET;
    process.env.JWT_REFRESH_SECRET = "b".repeat(64);

    expect(() => validateEnv()).toThrow(
      "JWT_SECRET is missing in environmental variables",
    );
  });
  it("should throw when JWT_REFRESH_SECRET is missing", () => {
    process.env.JWT_SECRET = "a".repeat(64);
    delete process.env.JWT_REFRESH_SECRET;

    expect(() => validateEnv()).toThrow(
      "JWT_REFRESH_SECRET is missing in environmental variables",
    );
  });
  it("should throw when JWT_SECRET is less than 64 characters", () => {
    process.env.JWT_SECRET = "a".repeat(63);
    process.env.JWT_REFRESH_SECRET = "b".repeat(64);

    expect(() => validateEnv()).toThrow(
      "JWT_SECRET must be at least 64 characters long",
    );
  });
  it("should throw when JWT_REFRESH_SECRET is less than 64 characters", () => {
  process.env.JWT_SECRET = "a".repeat(64);
  process.env.JWT_REFRESH_SECRET = "b".repeat(63);

  expect(() => validateEnv()).toThrow(
    "JWT_REFRESH_SECRET must be at least 64 characters long",
  );
});
});
