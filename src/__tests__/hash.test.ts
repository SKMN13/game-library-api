import { prepareValue, hashValue, compareValue } from "../utils/hash";

describe("prepareValue", () => {
  it("should return a SHA-256 hash", () => {
    const result = prepareValue("test123");
    expect(result).toHaveLength(64);
    expect(result).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("hashValue", () => {
  it("should hash the given value using bcrypt", async () => {
    const result = await hashValue("test123");

    expect(result).not.toBe("test123");
    expect(result).toMatch(/^\$2[aby]\$/);
  });
});

describe("compareValue", () => {
  it("should return true when value matches the hash", async () => {
    const hash = await hashValue("test123");
    const result = await compareValue("test123", hash);

    expect(result).toBe(true);
  });
  it("should return false when value does not match the hash", async () => {
    const hash = await hashValue("test123");
    const result = await compareValue("wrong123", hash);

    expect(result).toBe(false);
  });
});
