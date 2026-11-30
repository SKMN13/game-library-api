import rateLimit from "express-rate-limit";

export const registerLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: "fail",
    message: "Too many registration attempts. Please try again later.",
  },
});
export const loginLimit = rateLimit({
  windowMs: 60 * 1000,
  standardHeaders: true,
  legacyHeaders: false,
  limit: process.env.NODE_ENV === "test" ? 1000 : 5,
  message: {
    status: "fail",
    message: "Too many login attempts,please try again later",
  },
});
export const refreshLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: "fail",
    message: "Too many refresh attempts,please refresh later",
  },
});

export const forgotPasswordLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    status: "fail",
    message: "Too many password reset requests. Please try again later.",
  },
});

export const resetPasswordLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    status: "fail",
    message: "Too many password reset attempts. Please try again later.",
  },
});

export const emailUpdateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 5,
  message: {
    status: "fail",
    message: "Too many email update requests,please try again later",
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

export const verifyEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 5,
  message: {
    status: "fail",
    message: "To many verify email requests,please try again later",
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});
