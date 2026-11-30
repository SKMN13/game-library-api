describe("Rate Limiter", () => {
  it("should use production limits outside test environment", () => {
    const originalENV = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      jest.resetModules();
      const rateLimitMock = jest.fn((options) => options);
      jest.doMock("express-rate-limit", () => ({
        __esModule: true,
        default: rateLimitMock,
      }));

      const {
        loginLimit,
        refreshLimit,
        forgotPasswordLimit,
        resetPasswordLimit,
        emailUpdateLimiter,
        verifyEmailLimiter,
        registerLimit,
      } = require("../middlewares/rateLimiter");

      expect(rateLimitMock).toHaveBeenCalledTimes(7);
      expect(loginLimit.limit).toBe(5);
      expect(refreshLimit.limit).toBe(10);
      expect(forgotPasswordLimit.limit).toBe(5);
      expect(resetPasswordLimit.limit).toBe(5);
      expect(emailUpdateLimiter.limit).toBe(5);
      expect(verifyEmailLimiter.limit).toBe(5);
      expect(registerLimit.limit).toBe(5);
    } finally {
      process.env.NODE_ENV = originalENV;
      jest.resetModules();
    }
  });
});
