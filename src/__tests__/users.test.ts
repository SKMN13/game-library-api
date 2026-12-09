import request from "supertest";
import app from "../app";
import { User } from "../models/userModels";
import { comparePassword, hashPassword } from "../utils/password";
import { generateRefreshToken, generateToken } from "../utils/jwt";
import crypto from "crypto";
import { createHash } from "crypto";
import { sendEmail } from "../utils/email";
import bcrypt from "bcrypt";
import { hashResetToken } from "../utils/resetToken";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { Game } from "../models/gameModels";
import { compareValue } from "../utils/hash";
import { REFRESH_TOKEN_MAX_AGE } from "../config/auth";
import express from "express";
import cookieParser from "cookie-parser";

jest.mock("../utils/email", () => ({
  sendEmail: jest.fn(),
}));
const createProductionRegisterApp = () => {
  const originalENV = process.env.NODE_ENV;

  process.env.NODE_ENV = "production";
  jest.resetModules();

  try {
    const { registerLimit } = require("../middlewares/rateLimiter");

    const testApp = express();
    testApp.use(express.json());

    testApp.post("/register", registerLimit, (req, res) => {
      res.status(200).json({ message: "Register route reached" });
    });

    return testApp;
  } finally {
    process.env.NODE_ENV = originalENV;
    jest.resetModules();
  }
};
const createProductionLoginApp = () => {
  const originalENV = process.env.NODE_ENV;

  process.env.NODE_ENV = "production";
  jest.resetModules();

  try {
    const { loginLimit } = require("../middlewares/rateLimiter");

    const testApp = express();
    testApp.use(express.json());
    testApp.use(cookieParser());

    testApp.post("/login", loginLimit, (req, res) => {
      res.status(200).json({ message: "Login route reached" });
    });

    return testApp;
  } finally {
    process.env.NODE_ENV = originalENV;
    jest.resetModules();
  }
};

describe("POST /users", () => {
  const testEmails = [
    "registertest@example.com",
    "uppercase@example.com",
    "trimemail@example.com",
    "trimusername@example.com",
  ];
  beforeAll(async () => {
    await User.deleteMany({
      email: { $in: testEmails },
    });
  });
  it("should register a new user successfully", async () => {
    const response = await request(app).post("/users").send({
      userName: "Register Test User",
      email: "registertest@example.com",
      password: "testpassword123",
    });

    expect(response.status).toBe(201);
    expect(response.body.data.email).toBe("registertest@example.com");
    expect(response.body.data.password).toBeUndefined();
    expect(response.body.data.role).toBeUndefined();
    expect(response.body.data.tokenVersion).toBeUndefined();

    const user = await User.findOne({
      email: "registertest@example.com",
    }).select("+password");

    expect(user).not.toBeNull();
    expect(user?.password).not.toBe("testpassword123");
  });

  it("should return 400 when username is missing", async () => {
    const response = await request(app).post("/users").send({
      email: "usernamemissing@example.com",
      password: "testexam123",
    });
    expect(response.status).toBe(400);
  });
  it("should return 400 when email is missing", async () => {
    const response = await request(app)
      .post("/users")
      .send({ userName: "Email Missing", password: "emailmissing123" });
    expect(response.status).toBe(400);
  });
  it("should return 400 when password is missing", async () => {
    const response = await request(app).post("/users").send({
      userName: "Password Missing",
      email: "passwordmissing@example.com",
    });
    expect(response.status).toBe(400);
  });
  it("should return 400 for invalid email", async () => {
    const response = await request(app).post("/users").send({
      userName: "Invalid Email",
      email: "invalid-email",
      password: "testpassword123",
    });
    expect(response.status).toBe(400);
  });
  it("should return 400 for short userName", async () => {
    const response = await request(app).post("/users").send({
      userName: "A",
      email: "shortname@example.com",
      password: "testpassword123",
    });
    expect(response.status).toBe(400);
  });
  it("should return 400 for short password", async () => {
    const response = await request(app).post("/users").send({
      userName: "First Test User",
      email: "duplicate@example.com",
      password: "333",
    });
    expect(response.status).toBe(400);
  });
  it("should return 400 for empty request body", async () => {
    const response = await request(app).post("/users").send({});
    expect(response.status).toBe(400);
  });
  it("should return 400 for whitespace userName", async () => {
    const response = await request(app).post("/users").send({
      userName: " ",
      email: "whitespace@example.com",
      password: "password135",
    });
    expect(response.status).toBe(400);
  });
  it("should return 400 for extra fields", async () => {
    const response = await request(app).post("/users").send({
      userName: "Extra Fields",
      email: "extrafields@example.com",
      password: "extrapassword135",
      role: "admin",
    });
    expect(response.status).toBe(400);
  });
  it("should return 400 for number userName", async () => {
    const response = await request(app).post("/users").send({
      userName: 123,
      email: "numbername@example.com",
      password: "num12367",
    });
    expect(response.status).toBe(400);
  });
  it("should return 400 for number password", async () => {
    const response = await request(app).post("/users").send({
      userName: "Number Password",
      email: "numpassword@example.com",
      password: 545,
    });
    expect(response.status).toBe(400);
  });
  it("should return 409 for duplicate email", async () => {
    const hashedPassword = await hashPassword("testpassword123");

    await User.create({
      userName: "Existing User",
      email: "registertest@example.com",
      password: hashedPassword,
    });

    const response = await request(app).post("/users").send({
      userName: "Duplicate User",
      email: "registertest@example.com",
      password: "testpassword123",
    });

    expect(response.status).toBe(409);
  });
  it("should convert email to lowercase", async () => {
    const response = await request(app).post("/users").send({
      userName: "Uppeercase User",
      email: "UPPERCASE@EXAMPLE.COM",
      password: "testpassword123",
    });
    expect(response.status).toBe(201);
    expect(response.body.data.email).toBe("uppercase@example.com");
    const user = await User.findOne({ email: "uppercase@example.com" });

    expect(user).not.toBeNull();
  });
  it("should not create user when registration data is invalid", async () => {
    const beforeCount = await User.countDocuments();
    const response = await request(app).post("/users").send({
      userName: "A",
      email: "shortname@example.com",
      password: "testpassword123",
    });
    const afterCount = await User.countDocuments();
    expect(response.status).toBe(400);
    expect(afterCount).toBe(beforeCount);
  });
  it("should return 400 when password exceeds 72 bytes", async () => {
    const response = await request(app)
      .post("/users")
      .send({
        userName: "Long Password",
        email: "longpassword@example.com",
        password: "あ".repeat(25),
      });

    expect(response.status).toBe(400);

    const user = await User.findOne({
      email: "longpassword@example.com",
    });

    expect(user).toBeNull();
  });
  it("should trim whitespace from email", async () => {
    const response = await request(app).post("/users").send({
      userName: "Trim Email User",
      email: "  trimemail@example.com  ",
      password: "testpassword123",
    });

    expect(response.status).toBe(201);
    expect(response.body.data.email).toBe("trimemail@example.com");

    const user = await User.findOne({
      email: "trimemail@example.com",
    });

    expect(user).not.toBeNull();
  });
  it("should trim whitespace from userName", async () => {
    const response = await request(app).post("/users").send({
      userName: "  Trim Username  ",
      email: "trimusername@example.com",
      password: "testpassword123",
    });

    expect(response.status).toBe(201);
    expect(response.body.data.userName).toBe("Trim Username");

    const user = await User.findOne({
      email: "trimusername@example.com",
    });

    expect(user?.userName).toBe("Trim Username");
  });
  it("should not create user when password hashing fails", async () => {
    const hashSpy = jest.spyOn(bcrypt, "hash").mockImplementationOnce(() => {
      throw new Error("Hashing failed");
    });

    const saveSpy = jest.spyOn(User.prototype, "save");

    const response = await request(app).post("/users").send({
      userName: "Hash Failure",
      email: "hashfailure@example.com",
      password: "testpassword123",
    });

    expect(response.status).toBe(500);
    expect(hashSpy).toHaveBeenCalledTimes(1);
    expect(saveSpy).not.toHaveBeenCalled();

    const user = await User.findOne({
      email: "hashfailure@example.com",
    });

    expect(user).toBeNull();

    hashSpy.mockRestore();
    saveSpy.mockRestore();
  });
  it("should return 500 when user save fails", async () => {
    const saveSpy = jest
      .spyOn(User.prototype, "save")
      .mockRejectedValueOnce(new Error("Database save failed"));

    const response = await request(app).post("/users").send({
      userName: "Save Failure",
      email: "savefailure@example.com",
      password: "testpassword123",
    });

    expect(response.status).toBe(500);
    expect(saveSpy).toHaveBeenCalledTimes(1);

    const user = await User.findOne({
      email: "savefailure@example.com",
    });

    expect(user).toBeNull();

    saveSpy.mockRestore();
  });
  afterEach(async () => {
    jest.resetAllMocks();
    await User.deleteMany({
      email: { $in: testEmails },
    });
  });
});

describe("POST /users/login", () => {
  beforeAll(async () => {
    await User.deleteMany({ email: "logintest@example.com" });
    const hashedPassword = await hashPassword("testpassword123");

    await User.create({
      userName: "Login User",
      email: "logintest@example.com",
      password: hashedPassword,
    });
  });
  it("should login user successfully", async () => {
    const response = await request(app)
      .post("/users/login")
      .send({ email: "logintest@example.com", password: "testpassword123" });
    expect(response.status).toBe(200);
    expect(response.body.data.token).toBeDefined();

    const cookies = response.headers["set-cookie"];

    expect(cookies).toBeDefined();
    expect(cookies?.[0]).toContain("refreshToken");
    expect(cookies?.[0]).toContain("HttpOnly");
    expect(response.body.data.refreshToken).toBeUndefined();
    expect(response.body.data.password).toBeUndefined();
    expect(response.body.data).toEqual({
      token: expect.any(String),
    });
    const user = await User.findOne({
      email: "logintest@example.com",
    }).select("+refreshToken +refreshTokenExpiresAt");

    const refreshCookie = cookies?.[0]?.split(";")[0]?.split("=")[1];
    expect(refreshCookie).toBeDefined();
    expect(user?.refreshToken).toBeDefined();
    expect(user?.refreshToken).not.toBe(refreshCookie);

    expect(user?.refreshTokenExpiresAt).toBeInstanceOf(Date);
    const expectedExpiry = Date.now() + REFRESH_TOKEN_MAX_AGE;

    expect(user!.refreshTokenExpiresAt!.getTime()).toBeGreaterThan(
      expectedExpiry - 5000,
    );

    expect(user!.refreshTokenExpiresAt!.getTime()).toBeLessThanOrEqual(
      expectedExpiry + 5000,
    );
  });
  it("should login user successfully when whiteSpace front and back email", async () => {
    const response = await request(app).post("/users/login").send({
      email: "   logintest@example.com    ",
      password: "testpassword123",
    });
    expect(response.status).toBe(200);
    expect(response.body.data.token).toBeDefined();

    const cookies = response.headers["set-cookie"];

    expect(cookies).toBeDefined();
    expect(cookies?.[0]).toContain("refreshToken");
    expect(cookies?.[0]).toContain("HttpOnly");
    expect(response.body.data.refreshToken).toBeUndefined();
    expect(response.body.data.password).toBeUndefined();
    expect(response.body.data).toEqual({
      token: expect.any(String),
    });
    const user = await User.findOne({
      email: "logintest@example.com",
    }).select("+refreshToken +refreshTokenExpiresAt");

    const refreshCookie = cookies?.[0]?.split(";")[0]?.split("=")[1];
    expect(refreshCookie).toBeDefined();
    expect(user?.refreshToken).toBeDefined();
    expect(user?.refreshToken).not.toBe(refreshCookie);

    expect(user?.refreshTokenExpiresAt).toBeInstanceOf(Date);
    const expectedExpiry = Date.now() + REFRESH_TOKEN_MAX_AGE;

    expect(user!.refreshTokenExpiresAt!.getTime()).toBeGreaterThan(
      expectedExpiry - 5000,
    );

    expect(user!.refreshTokenExpiresAt!.getTime()).toBeLessThanOrEqual(
      expectedExpiry + 5000,
    );
  });
  it("should reject login with incorrect password", async () => {
    const response = await request(app)
      .post("/users/login")
      .send({ email: "logintest@example.com", password: "wrongpassword" });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  it("should reject login with existing user", async () => {
    const response = await request(app).post("/users/login").send({
      email: "unknown-user@example.com",
      password: "testpassword123",
    });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
    expect(response.headers["set-cookie"]).toBeUndefined();
  });
  it("should reject login without email", async () => {
    const response = await request(app).post("/users/login").send({
      password: "testpassword123",
    });
    expect(response.status).toBe(400);
  });
  it("should reject login without password", async () => {
    const response = await request(app).post("/users/login").send({
      email: "logintest@example.com",
    });
    expect(response.status).toBe(400);
  });
  it("should reject login with empty body", async () => {
    const response = await request(app).post("/users/login").send({});

    expect(response.status).toBe(400);
  });
  it("should reject login with invalid email format", async () => {
    const response = await request(app)
      .post("/users/login")
      .send({ email: "Invalid-email", password: "testpassword123" });

    expect(response.status).toBe(400);
  });
  it("should reject login with empty password", async () => {
    const response = await request(app)
      .post("/users/login")
      .send({ email: "logintest@example.com", password: "" });

    expect(response.status).toBe(400);
  });
  it("should reject login with extra fields", async () => {
    const response = await request(app).post("/users/login").send({
      email: "logintest@example.com",
      password: "testpassword123",
      role: "user",
    });

    expect(response.status).toBe(400);
  });
  it("should reject login with number email", async () => {
    const response = await request(app).post("/users/login").send({
      email: 123,
      password: "testpassword123",
    });

    expect(response.status).toBe(400);
  });
  it("should reject login with number password", async () => {
    const response = await request(app).post("/users/login").send({
      email: "logintest@example.com",
      password: 777,
    });

    expect(response.status).toBe(400);
  });
  it("should allow login with uppercase email", async () => {
    const response = await request(app).post("/users/login").send({
      email: "LOGINTEST@EXAMPLE.COM",
      password: "testpassword123",
    });

    expect(response.status).toBe(200);
    expect(response.body.data.token).toBeDefined();

    const cookies = response.headers["set-cookie"];

    expect(cookies).toBeDefined();
    expect(cookies?.[0]).toContain("refreshToken");
    expect(cookies?.[0]).toContain("HttpOnly");
    expect(response.body.data.refreshToken).toBeUndefined();
    expect(response.body.data.password).toBeUndefined();
    const user = await User.findOne({
      email: "logintest@example.com",
    }).select("+refreshToken +refreshTokenExpiresAt");

    const refreshCookie = cookies?.[0]?.split(";")[0]?.split("=")[1];
    expect(refreshCookie).toBeDefined();
    expect(user?.refreshToken).toBeDefined();
    expect(user?.refreshToken).not.toBe(refreshCookie);

    expect(user?.refreshTokenExpiresAt).toBeInstanceOf(Date);
    expect(user!.refreshTokenExpiresAt!.getTime()).toBeGreaterThan(Date.now());
  });
  it("should allow login with mixed case email", async () => {
    const response = await request(app).post("/users/login").send({
      email: "lOGinTest@Example.coM",
      password: "testpassword123",
    });

    expect(response.status).toBe(200);
    expect(response.body.data.token).toBeDefined();

    const cookies = response.headers["set-cookie"];

    expect(cookies).toBeDefined();
    expect(cookies?.[0]).toContain("refreshToken");
    expect(cookies?.[0]).toContain("HttpOnly");
    expect(response.body.data.refreshToken).toBeUndefined();
    expect(response.body.data.password).toBeUndefined();
    const user = await User.findOne({
      email: "logintest@example.com",
    }).select("+refreshToken +refreshTokenExpiresAt");

    const refreshCookie = cookies?.[0]?.split(";")[0]?.split("=")[1];
    expect(refreshCookie).toBeDefined();
    expect(user?.refreshToken).toBeDefined();
    expect(user?.refreshToken).not.toBe(refreshCookie);

    expect(user?.refreshTokenExpiresAt).toBeInstanceOf(Date);
    expect(user!.refreshTokenExpiresAt!.getTime()).toBeGreaterThan(Date.now());
  });
  it("should not modify refresh token when login fails", async () => {
    const userBefore = await User.findOne({
      email: "logintest@example.com",
    }).select("+refreshToken +refreshTokenExpiresAt");

    expect(userBefore?.refreshToken).toBeDefined();
    expect(userBefore?.refreshTokenExpiresAt).toBeInstanceOf(Date);

    const previousRefreshToken = userBefore!.refreshToken;
    const previousExpiry = userBefore!.refreshTokenExpiresAt;

    const response = await request(app).post("/users/login").send({
      email: "logintest@example.com",
      password: "wrongpassword123",
    });

    expect(response.status).toBe(401);
    expect(response.headers["set-cookie"]).toBeUndefined();

    const userAfter = await User.findOne({
      email: "logintest@example.com",
    }).select("+refreshToken +refreshTokenExpiresAt");

    expect(userAfter?.refreshToken).toBe(previousRefreshToken);

    expect(userAfter?.refreshTokenExpiresAt?.getTime()).toBe(
      previousExpiry!.getTime(),
    );
  });
  it("should not use the old refresh token after a new login", async () => {
    const oldLogin = await request(app)
      .post("/users/login")
      .send({ email: "logintest@example.com", password: "testpassword123" });
    const oldCookies = oldLogin?.headers["set-cookie"];
    const oldRefreshToken = oldCookies?.[0]?.split(";")?.[0]?.split("=")[1];

    expect(oldLogin.status).toBe(200);
    expect(oldRefreshToken).toBeDefined();
    const newLogin = await request(app)
      .post("/users/login")
      .send({ email: "logintest@example.com", password: "testpassword123" });
    const newCookies = newLogin?.headers["set-cookie"];
    const newRefreshToken = newCookies?.[0]?.split(";")?.[0]?.split("=")[1];

    expect(newLogin.status).toBe(200);
    expect(newRefreshToken).toBeDefined();

    expect(newRefreshToken).not.toBe(oldRefreshToken);

    const user = await User.findOne({ email: "logintest@example.com" }).select(
      "+refreshToken",
    );

    expect(user).not.toBeNull();
    expect(user?.refreshToken).toBeDefined();
    const oldTokenMatch = await compareValue(
      oldRefreshToken!,
      user!.refreshToken!,
    );

    expect(oldTokenMatch).toBe(false);
    const newTokenMatch = await compareValue(
      newRefreshToken!,
      user!.refreshToken!,
    );

    expect(newTokenMatch).toBe(true);
  });
  it("should return 500 when login doesn't save", async () => {
    await User.updateOne(
      { email: "logintest@example.com" },
      {
        $unset: {
          refreshToken: "",
          refreshTokenExpiresAt: "",
        },
      },
    );
    jest
      .spyOn(User.prototype, "save")
      .mockRejectedValueOnce(new Error("Database error"));

    const loginResponse = await request(app)
      .post("/users/login")
      .send({ email: "logintest@example.com", password: "testpassword123" });

    expect(loginResponse.status).toBe(500);
    const cookies = loginResponse?.headers["set-cookie"];

    expect(cookies).toBeUndefined();
    const user = await User.findOne({ email: "logintest@example.com" }).select(
      "+refreshToken +refreshTokenExpiresAt",
    );
    expect(user).not.toBeNull();
    expect(user?.refreshToken).toBeUndefined();
    expect(user?.refreshTokenExpiresAt).toBeUndefined();
  });
  it("should return 500 when cookies undefined", async () => {
    await User.updateOne(
      { email: "logintest@example.com" },
      {
        $unset: {
          refreshToken: "",
          refreshTokenExpiresAt: "",
        },
      },
    );
    jest.spyOn(jwt, "sign").mockImplementationOnce(() => {
      throw new Error("Refresh token generation failed");
    });

    const loginResponse = await request(app)
      .post("/users/login")
      .send({ email: "logintest@example.com", password: "testpassword123" });

    expect(loginResponse.status).toBe(500);
    const cookies = loginResponse?.headers["set-cookie"];

    expect(cookies).toBeUndefined();
    const user = await User.findOne({ email: "logintest@example.com" }).select(
      "+refreshToken +refreshTokenExpiresAt",
    );
    expect(user).not.toBeNull();
    expect(user?.refreshToken).toBeUndefined();
    expect(user?.refreshTokenExpiresAt).toBeUndefined();
  });
  it("should return 500 when refresh token undefined", async () => {
    await User.updateOne(
      { email: "logintest@example.com" },
      {
        $unset: {
          refreshToken: "",
          refreshTokenExpiresAt: "",
        },
      },
    );
    jest
      .spyOn(jwt, "sign")
      .mockImplementationOnce(() => "mock-access-token")
      .mockImplementationOnce(() => {
        throw new Error("Refresh token generation failed");
      });

    const loginResponse = await request(app)
      .post("/users/login")
      .send({ email: "logintest@example.com", password: "testpassword123" });

    expect(loginResponse.status).toBe(500);
    const cookies = loginResponse?.headers["set-cookie"];

    expect(cookies).toBeUndefined();
    const user = await User.findOne({ email: "logintest@example.com" }).select(
      "+refreshToken +refreshTokenExpiresAt",
    );
    expect(user).not.toBeNull();
    expect(user?.refreshToken).toBeUndefined();
    expect(user?.refreshTokenExpiresAt).toBeUndefined();
  });
  it("should return 500 when generate token undefined", async () => {
    await User.updateOne(
      { email: "logintest@example.com" },
      {
        $unset: {
          refreshToken: "",
          refreshTokenExpiresAt: "",
        },
      },
    );
    const signSpy = jest
      .spyOn(jwt, "sign")
      .mockImplementationOnce(() => {
        throw new Error("Access token generation failed");
      })
      .mockImplementationOnce(() => "mock-access-token");

    const loginResponse = await request(app)
      .post("/users/login")
      .send({ email: "logintest@example.com", password: "testpassword123" });

    expect(loginResponse.status).toBe(500);
    const cookies = loginResponse?.headers["set-cookie"];

    expect(cookies).toBeUndefined();
    const user = await User.findOne({ email: "logintest@example.com" }).select(
      "+refreshToken +refreshTokenExpiresAt",
    );
    expect(user).not.toBeNull();
    expect(user?.refreshToken).toBeUndefined();
    expect(user?.refreshTokenExpiresAt).toBeUndefined();
    expect(signSpy).toHaveBeenCalledTimes(1);
  });
  it("should return 500 when password comparison throws error", async () => {
    await User.updateOne(
      { email: "logintest@example.com" },
      {
        $unset: {
          refreshToken: "",
          refreshTokenExpiresAt: "",
        },
      },
    );

    const compareSpy = jest
      .spyOn(bcrypt, "compare")
      .mockImplementationOnce(() =>
        Promise.reject(new Error("Password comparison failed")),
      );

    const generateSpy = jest.spyOn(jwt, "sign");

    const loginResponse = await request(app).post("/users/login").send({
      email: "logintest@example.com",
      password: "testpassword123",
    });

    expect(loginResponse.status).toBe(500);
    expect(loginResponse.headers["set-cookie"]).toBeUndefined();

    const user = await User.findOne({
      email: "logintest@example.com",
    }).select("+refreshToken +refreshTokenExpiresAt");

    expect(user).not.toBeNull();
    expect(user?.refreshToken).toBeUndefined();
    expect(user?.refreshTokenExpiresAt).toBeUndefined();

    expect(compareSpy).toHaveBeenCalledTimes(1);
    expect(generateSpy).not.toHaveBeenCalled();
  });

  it("should return 500 when failed to find the user", async () => {
    await User.updateOne(
      { email: "logintest@example.com" },
      {
        $unset: {
          refreshToken: "",
          refreshTokenExpiresAt: "",
        },
      },
    );

    const findSpy = jest.spyOn(User, "findOne").mockReturnValueOnce({
      select: jest
        .fn()
        .mockRejectedValueOnce(new Error("failed to find the user")),
    } as any);

    const generateSpy = jest.spyOn(jwt, "sign");

    const loginResponse = await request(app).post("/users/login").send({
      email: "logintest@example.com",
      password: "testpassword123",
    });

    expect(loginResponse.status).toBe(500);
    expect(loginResponse.headers["set-cookie"]).toBeUndefined();
    expect(findSpy).toHaveBeenCalledTimes(1);
    expect(generateSpy).not.toHaveBeenCalled();

    findSpy.mockRestore();
    generateSpy.mockRestore();

    const user = await User.findOne({
      email: "logintest@example.com",
    }).select("+refreshToken +refreshTokenExpiresAt");

    expect(user).not.toBeNull();
    expect(user?.refreshToken).toBeUndefined();
    expect(user?.refreshTokenExpiresAt).toBeUndefined();
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await User.deleteMany({ email: "logintest@example.com" });
  });
});

describe("POST /users/refresh", () => {
  beforeAll(async () => {
    await User.deleteMany({ email: "refreshtest@example.com" });
    const hashedPassword = await hashPassword("testpassword123");
    await User.create({
      userName: "Refresh Test User",
      email: "refreshtest@example.com",
      password: hashedPassword,
      role: "user",
    });
  });
  it("should test refresh token", async () => {
    const loginResponse = await request(app)
      .post("/users/login")
      .send({ email: "refreshtest@example.com", password: "testpassword123" });
    await new Promise((resolve) => setTimeout(resolve, 10));
    const cookies = loginResponse.headers["set-cookie"];
    const refreshToken = cookies?.[0]?.split(";")?.[0]?.split("=")[1];

    expect(loginResponse.status).toBe(200);
    expect(refreshToken).toBeDefined();
    const userBefore = await User.findOne({
      email: "refreshtest@example.com",
    }).select("+refreshToken +refreshTokenExpiresAt");

    const oldRefreshToken = userBefore?.refreshToken;

    expect(oldRefreshToken).toBeDefined();

    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`)
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(200);
    expect(response.body.data.token).toBeDefined();
    expect(response.headers["access-control-allow-origin"]).toBe(
      process.env.CLIENT_URL,
    );
    const newCookies = response.headers["set-cookie"];
    expect(newCookies).toBeDefined();
    expect(newCookies?.[0]).toContain("refreshToken");
    expect(newCookies?.[0]).toContain("HttpOnly");
    expect(response.body.data.refreshToken).toBeUndefined();

    const newRefreshToken = newCookies?.[0]?.split(";")[0]?.split("=")[1];

    expect(newRefreshToken).toBeDefined();
    expect(newRefreshToken).not.toBe(refreshToken);

    const user = await User.findOne({
      email: "refreshtest@example.com",
    }).select("+refreshToken +refreshTokenExpiresAt");

    expect(user?.refreshToken).toBeDefined();
    expect(user?.refreshToken).not.toBe(oldRefreshToken);
    expect(user?.refreshToken).not.toBe(newRefreshToken);

    const oldExpiry = userBefore?.refreshTokenExpiresAt;

    expect(oldExpiry).toBeInstanceOf(Date);
    expect(user?.refreshToken).not.toBe(oldRefreshToken);
    expect(user?.refreshTokenExpiresAt).toBeInstanceOf(Date);
    expect(user!.refreshTokenExpiresAt!.getTime()).toBeGreaterThan(Date.now());
    expect(user!.refreshTokenExpiresAt!.getTime()).toBeGreaterThan(
      oldExpiry!.getTime(),
    );
  });
  it("should reject old refresh token reuse", async () => {
    const loginResponse = await request(app).post("/users/login").send({
      email: "refreshtest@example.com",
      password: "testpassword123",
    });
    const cookies = loginResponse.headers["set-cookie"];
    const refreshToken = cookies?.[0]?.split(";")[0]?.split("=")[1];
    expect(loginResponse.status).toBe(200);
    expect(refreshToken).toBeDefined();

    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`)
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(200);
    expect(response.body.data.token).toBeDefined();
    expect(response.body.data.refreshToken).toBeUndefined();

    const newResponse = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`)
      .set("Origin", "http://localhost:5173");

    expect(newResponse.status).toBe(401);
  });
  it("should reject refresh request without cookie", async () => {
    const response = await request(app)
      .post("/users/refresh")
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(400);
  });
  it("should reject refresh request without origin", async () => {
    const loginResponse = await request(app).post("/users/login").send({
      email: "refreshtest@example.com",
      password: "testpassword123",
    });
    const cookies = loginResponse.headers["set-cookie"];
    const refreshToken = cookies?.[0]?.split(";")[0]?.split("=")[1];
    expect(loginResponse.status).toBe(200);
    expect(refreshToken).toBeDefined();
    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`);

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Invalid request origin");
  });
  it("should reject refresh request with invalid origin", async () => {
    const response = await request(app)
      .post("/users/refresh")
      .set("Origin", "https://attacker.com");

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Invalid request origin");
  });
  it("should allow refresh request with valid origin", async () => {
    const loginResponse = await request(app).post("/users/login").send({
      email: "refreshtest@example.com",
      password: "testpassword123",
    });

    const cookies = loginResponse.headers["set-cookie"];
    const refreshToken = cookies?.[0]?.split(";")[0]?.split("=")[1];

    expect(loginResponse.status).toBe(200);
    expect(refreshToken).toBeDefined();

    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`)
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(200);
    expect(response.body.data.token).toBeDefined();
  });
  it("should reject refresh request with empty origin", async () => {
    const response = await request(app)
      .post("/users/refresh")
      .set("Origin", "");

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Invalid request origin");
  });
  it("should reject refresh request invaild refresh token", async () => {
    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", "refreshToken=invalid-token")
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(401);
  });
  it("should reject refresh token without userId", async () => {
    const refreshToken = jwt.sign(
      {
        role: "user",
        tokenVersion: 0,
      },
      process.env.JWT_REFRESH_SECRET as string,
    );
    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`)
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid refresh token");
  });
  it("should reject refresh token when user not found", async () => {
    const existingUser = new mongoose.Types.ObjectId().toString();
    const refreshToken = jwt.sign(
      {
        userId: existingUser,
        role: "user",
        tokenVersion: 0,
      },
      process.env.JWT_REFRESH_SECRET as string,
    );

    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`)
      .set("Origin", "http://localhost:5173");
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid refresh token");
  });
  it("should reject expired refresh token", async () => {
    const loginResponse = await request(app)
      .post("/users/login")
      .send({ email: "refreshtest@example.com", password: "testpassword123" });
    const cookies = loginResponse.headers["set-cookie"];
    const refreshToken = cookies?.[0]?.split(";")?.[0]?.split("=")[1];
    expect(loginResponse.status).toBe(200);
    expect(refreshToken).toBeDefined();

    await User.findOneAndUpdate(
      { email: "refreshtest@example.com" },
      { refreshTokenExpiresAt: new Date(Date.now() - 1000) },
    );

    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`)
      .set("Origin", "http://localhost:5173");
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Refresh token expired");
  });

  it("should reject refresh token without expiry date", async () => {
    const loginResponse = await request(app).post("/users/login").send({
      email: "refreshtest@example.com",
      password: "testpassword123",
    });

    const cookies = loginResponse.headers["set-cookie"];
    const refreshToken = cookies?.[0]?.split(";")[0]?.split("=")[1];

    expect(loginResponse.status).toBe(200);
    expect(refreshToken).toBeDefined();

    await User.findOneAndUpdate(
      { email: "refreshtest@example.com" },
      { $unset: { refreshTokenExpiresAt: 1 } },
    );

    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`)
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Refresh token expired");
  });
  it("should reject refresh token with revoked token version", async () => {
    const loginResponse = await request(app)
      .post("/users/login")
      .send({ email: "refreshtest@example.com", password: "testpassword123" });
    const cookies = loginResponse.headers["set-cookie"];
    const refreshToken = cookies?.[0]?.split(";")?.[0]?.split("=")[1];
    expect(loginResponse.status).toBe(200);
    expect(refreshToken).toBeDefined();
    await User.findOneAndUpdate(
      { email: "refreshtest@example.com" },
      { tokenVersion: 1 },
    );
    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`)
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Token has been revoked");
  });
  it("should allow only one concurrent refresh request", async () => {
    const loginResponse = await request(app).post("/users/login").send({
      email: "refreshtest@example.com",
      password: "testpassword123",
    });

    const cookies = loginResponse.headers["set-cookie"];
    const refreshToken = cookies?.[0]?.split(";")[0]?.split("=")[1];

    expect(loginResponse.status).toBe(200);
    expect(refreshToken).toBeDefined();

    const responses = await Promise.all([
      request(app)
        .post("/users/refresh")
        .set("Cookie", `refreshToken=${refreshToken}`)
        .set("Origin", "http://localhost:5173"),

      request(app)
        .post("/users/refresh")
        .set("Cookie", `refreshToken=${refreshToken}`)
        .set("Origin", "http://localhost:5173"),
    ]);

    const statuses = responses.map((response) => response.status).sort();

    expect(statuses).toEqual([200, 401]);
  });
  it("should reject refresh token with invalid role", async () => {
    const refreshToken = jwt.sign(
      {
        userId: new mongoose.Types.ObjectId().toString(),
        role: "superadmin",
        tokenVersion: 0,
      },
      process.env.JWT_REFRESH_SECRET as string,
    );

    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`)
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid refresh token");
  });

  it("should reject refresh token with invalid tokenVersion", async () => {
    const refreshToken = jwt.sign(
      {
        userId: new mongoose.Types.ObjectId().toString(),
        role: "user",
        tokenVersion: "0",
      },
      process.env.JWT_REFRESH_SECRET as string,
    );

    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`)
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid refresh token");
  });
  afterAll(async () => {
    await User.deleteMany({ email: "refreshtest@example.com" });
  });
});

describe("POST /users/logout", () => {
  const testEmails = [
    "testdelete@example.com",
    "testdelete2@example.com",
    "clearcookies@example.com",
    "testuser@example.com",
    "testuser2@example.com",
  ];
  beforeAll(async () => {
    await User.deleteMany({
      email: { $in: testEmails },
    });
  });
  it("should return logged-out by the logged-in user", async () => {
    const hashedPassword = await hashPassword("testpassword123");
    await User.create({
      userName: "Test Delete",
      email: "testdelete@example.com",
      password: hashedPassword,
      role: "user",
    });

    const loginResponse = await request(app).post("/users/login").send({
      email: "testdelete@example.com",
      password: "testpassword123",
    });

    expect(loginResponse.status).toBe(200);

    const logoutResponse = await request(app)
      .post("/users/logout")
      .set("Authorization", `Bearer ${loginResponse.body.data.token}`);

    expect(logoutResponse.status).toBe(200);
  });

  it("should clear refresh token from database", async () => {
    const hashedPassword = await hashPassword("testpassword123");
    const user = await User.create({
      userName: "Second Test Delete",
      email: "testdelete2@example.com",
      password: hashedPassword,
      role: "user",
    });

    const loginResponse = await request(app).post("/users/login").send({
      email: "testdelete2@example.com",
      password: "testpassword123",
    });

    expect(loginResponse.status).toBe(200);

    const beforeLogout = await User.findById(user.id).select("+tokenVersion");

    const logoutResponse = await request(app)
      .post("/users/logout")
      .set("Authorization", `Bearer ${loginResponse.body.data.token}`);

    expect(logoutResponse.status).toBe(200);

    const updateUser = await User.findById(user._id).select(
      "+refreshToken +refreshTokenExpiresAt +tokenVersion",
    );

    expect(updateUser?.refreshToken).toBeUndefined();
    expect(updateUser?.refreshTokenExpiresAt).toBeUndefined();
    expect(updateUser?.tokenVersion).toBe(
      (beforeLogout?.tokenVersion ?? 0) + 1,
    );
  });
  it("should return clear cookies", async () => {
    const hashedPassword = await hashPassword("testpassword123");
    await User.create({
      userName: "Clear Cookies",
      email: "clearcookies@example.com",
      password: hashedPassword,
      role: "user",
    });
    const loginResponse = await request(app)
      .post("/users/login")
      .send({ email: "clearcookies@example.com", password: "testpassword123" });

    const cookies = loginResponse.headers["set-cookie"];

    const refreshToken = cookies?.[0]?.split(";")[0]?.split("=")[1];

    expect(loginResponse.status).toBe(200);
    expect(refreshToken).toBeDefined();

    const logoutResponse = await request(app)
      .post("/users/logout")
      .set("Authorization", `Bearer ${loginResponse.body.data.token}`);

    expect(logoutResponse.status).toBe(200);

    const clearcookies = logoutResponse.headers["set-cookie"];

    expect(clearcookies).toBeDefined();
    expect(clearcookies?.[0]).toContain("refreshToken");
    expect(clearcookies?.[0]).toContain("Expires");
    expect(clearcookies?.[0]).toContain("HttpOnly");
  });
  it("should reject logout with missing token", async () => {
    const logoutResponse = await request(app).post("/users/logout");

    expect(logoutResponse.status).toBe(401);
  });
  it("should reject logout with invalid token", async () => {
    const logoutResponse = await request(app)
      .post("/users/logout")
      .set("Authorization", "Bearer Invalid-Token");

    expect(logoutResponse.status).toBe(401);
  });

  it("should reject revoked refresh token", async () => {
    const hashedPassword = await hashPassword("testpassword123");
    await User.create({
      userName: "Third Test",
      email: "testuser@example.com",
      password: hashedPassword,
      role: "user",
    });
    const loginResponse = await request(app)
      .post("/users/login")
      .send({ email: "testuser@example.com", password: "testpassword123" });

    const cookies = loginResponse.headers["set-cookie"];

    const refreshToken = cookies?.[0]?.split(";")[0]?.split("=")[1];

    expect(loginResponse.status).toBe(200);
    expect(refreshToken).toBeDefined();

    const logoutResponse = await request(app)
      .post("/users/logout")
      .set("Authorization", `Bearer ${loginResponse.body.data.token}`)
      .set("Cookie", `refreshToken=${refreshToken}`);

    expect(logoutResponse.status).toBe(200);

    const response = await request(app)
      .post("/users/refresh")
      .set("Cookie", `refreshToken=${refreshToken}`)
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(401);
  });
  it("should reject requests using revoked access token", async () => {
    const hashedPassword = await hashPassword("testpassword123");
    await User.create({
      userName: "Third Test",
      email: "testuser2@example.com",
      password: hashedPassword,
      role: "user",
    });
    const loginResponse = await request(app)
      .post("/users/login")
      .send({ email: "testuser2@example.com", password: "testpassword123" });

    const cookies = loginResponse.headers["set-cookie"];

    const refreshToken = cookies?.[0]?.split(";")[0]?.split("=")[1];

    expect(loginResponse.status).toBe(200);
    expect(refreshToken).toBeDefined();

    const logoutResponse = await request(app)
      .post("/users/logout")
      .set("Authorization", `Bearer ${loginResponse.body.data.token}`)
      .set("Cookie", `refreshToken=${refreshToken}`);

    expect(logoutResponse.status).toBe(200);

    const revokedTokenResponse = await request(app)
      .patch("/users/update")
      .set("Authorization", `Bearer ${loginResponse.body.data.token}`);

    expect(revokedTokenResponse.status).toBe(401);
    expect(revokedTokenResponse.body.message).toBe("token has been revoked");
  });

  afterAll(async () => {
    await User.deleteMany({
      email: { $in: testEmails },
    });
  });
});

describe("POST /users/change-password", () => {
  let accessToken: string;
  beforeEach(async () => {
    await User.deleteOne({ email: "changepasswordtest@example.com" });
    const hashedPassword = await hashPassword("testpassword123");

    const user = await User.create({
      userName: "Test Change Password",
      email: "changepasswordtest@example.com",
      password: hashedPassword,
      tokenVersion: 0,
    });
    accessToken = generateToken(user.id, user.role, user.tokenVersion);
  });
  it("should allow user change password successfully", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        currentPassword: "testpassword123",
        newPassword: "newpassword123",
      });
    expect(response.status).toBe(200);
    expect(response.body.message).toBe(
      "Password changed successfully. Please log in again.",
    );
    expect(response.headers["set-cookie"]).toEqual(
      expect.arrayContaining([expect.stringContaining("refreshToken=;")]),
    );
  });
  it("should check new password is stored with hashed", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        currentPassword: "testpassword123",
        newPassword: "newpassword123",
      });
    expect(response.status).toBe(200);
    const user = await User.findOne({
      email: "changepasswordtest@example.com",
    }).select("+password");

    expect(user).not.toBeNull();

    const isPasswordmatched = await comparePassword(
      "newpassword123",
      user!.password,
    );
    expect(isPasswordmatched).toBe(true);
  });
  it("should reject user login with old password", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        currentPassword: "testpassword123",
        newPassword: "newpassword123",
      });
    expect(response.status).toBe(200);

    const loginResponse = await request(app).post("/users/login").send({
      email: "changepasswordtest@example.com",
      password: "testpassword123",
    });

    expect(loginResponse.status).toBe(401);
  });
  it("should user login with new password", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        currentPassword: "testpassword123",
        newPassword: "newpassword123",
      });
    expect(response.status).toBe(200);

    const loginResponse = await request(app).post("/users/login").send({
      email: "changepasswordtest@example.com",
      password: "newpassword123",
    });

    expect(loginResponse.status).toBe(200);
  });
  it("should cleanup tokenVersion and refreshToken", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        currentPassword: "testpassword123",
        newPassword: "newpassword123",
      });
    expect(response.status).toBe(200);

    const user = await User.findOne({
      email: "changepasswordtest@example.com",
    }).select("+refreshToken +refreshTokenExpiresAt +tokenVersion");

    expect(user).not.toBeNull();
    expect(user?.refreshToken).toBeUndefined();
    expect(user?.refreshTokenExpiresAt).toBeUndefined();
    expect(user?.tokenVersion).toBe(1);
  });
  it("should return 400 with wrong password", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        currentPassword: "tetpassword123",
        newPassword: "newpassword123",
      });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Current password is incorrect");
  });
  it("should return 400 with same password", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        currentPassword: "testpassword123",
        newPassword: "testpassword123",
      });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "New password must be different from current password",
    );
  });
  it("should return 400 with current password is missing", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        newPassword: "newpassword123",
      });
    expect(response.status).toBe(400);
  });
  it("should return 400 with new password is missing", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        currentPassword: "testpassword123",
      });
    expect(response.status).toBe(400);
  });
  it("should return 400 with new password is shorter than 6", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        currentPassword: "testpassword123",
        newPassword: "nw123",
      });
    expect(response.status).toBe(400);
  });
  it("should return 400 with extra fields", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        currentPassword: "testpassword123",
        newPassword: "newpassword123",
        role: "user",
      });
    expect(response.status).toBe(400);
  });
  it("should return 400 with empty request body", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({});
    expect(response.status).toBe(400);
  });
  it("should reject old access token after password change", async () => {
    const response = await request(app)
      .post("/users/change-password")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        currentPassword: "testpassword123",
        newPassword: "newpassword123",
      });

    expect(response.status).toBe(200);

    const profileResponse = await request(app)
      .get("/users/me")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(profileResponse.status).toBe(401);
    expect(profileResponse.body.message).toBe("token has been revoked");
  });

  afterAll(async () => {
    await User.deleteOne({ email: "changepasswordtest@example.com" });
  });
});

describe("POST /users/forgot-password", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    jest.mocked(sendEmail).mockResolvedValue({ id: "test-email-id" });
    await User.deleteOne({ email: "forgotpasswordtest@example.com" });
    const hashedPassword = await hashPassword("testpassword123");
    await User.create({
      userName: "Test User",
      email: "forgotpasswordtest@example.com",
      password: hashedPassword,
      tokenVersion: 0,
    });
  });
  it("should get forgot password successfully", async () => {
    jest.mocked(sendEmail).mockResolvedValue({ id: "test-email-id" });
    const response = await request(app)
      .post("/users/forgot-password")
      .send({ email: "forgotpasswordtest@example.com" });
    expect(response.status).toBe(200);
    expect(response.body.message).toBe(
      "If the email is registered, a password reset link will be sent.",
    );
    expect(sendEmail).toHaveBeenCalledTimes(1);

    expect(sendEmail).toHaveBeenCalledWith(
      "forgotpasswordtest@example.com",
      "Reset Your Password - Gaming Library",
      expect.any(String),
    );
  });
  it("should store hashed reset token", async () => {
    jest.mocked(sendEmail).mockResolvedValue({ id: "test-email-id" });
    const response = await request(app)
      .post("/users/forgot-password")
      .send({ email: "forgotpasswordtest@example.com" });

    const user = await User.findOne({
      email: "forgotpasswordtest@example.com",
    }).select("+passwordResetToken");

    const emailBody = jest.mocked(sendEmail).mock.calls[0]?.[2];

    const tokenMatch = emailBody?.match(/token=([a-f0-9]{64})/);

    const resetToken = tokenMatch?.[1];

    expect(response.status).toBe(200);
    expect(user).not.toBeNull();
    expect(resetToken).toBeDefined();

    expect(user?.passwordResetToken).toBe(hashResetToken(resetToken!));
    expect(user?.passwordResetToken).not.toBe(resetToken);
  });
  it("should check password reset token expiry", async () => {
    jest.mocked(sendEmail).mockResolvedValue({ id: "test-email-id" });

    const response = await request(app)
      .post("/users/forgot-password")
      .send({ email: "forgotpasswordtest@example.com" });

    const user = await User.findOne({
      email: "forgotpasswordtest@example.com",
    }).select("+passwordResetExpiresAt");
    expect(response.status).toBe(200);
    expect(user).not.toBeNull();
    expect(user?.passwordResetExpiresAt).toBeInstanceOf(Date);
    expect(user!.passwordResetExpiresAt!.getTime()).toBeGreaterThan(Date.now());
    const expiryTime = user!.passwordResetExpiresAt!.getTime();
    expect(expiryTime).toBeLessThanOrEqual(Date.now() + 15 * 60 * 1000);
  });
  it("should not send email when user does not exist", async () => {
    const response = await request(app)
      .post("/users/forgot-password")
      .send({ email: "testemail@example.com" });
    expect(response.status).toBe(200);
    expect(response.body.message).toBe(
      "If the email is registered, a password reset link will be sent.",
    );
    expect(sendEmail).toHaveBeenCalledTimes(0);
  });
  it.each(["Invalid-email", "test@", "@example.com", ""])(
    "should return 400 with when invalid email address or empty",
    async (email) => {
      const response = await request(app)
        .post("/users/forgot-password")
        .send({ email });
      expect(response.status).toBe(400);
      expect(sendEmail).not.toHaveBeenCalled();
      const user = await User.findOne({ email }).select("+passwordResetToken");

      expect(user?.passwordResetToken).toBeUndefined();
    },
  );
  it("should return 400 when empty request body", async () => {
    const response = await request(app).post("/users/forgot-password").send();
    expect(response.status).toBe(400);
    expect(sendEmail).not.toHaveBeenCalled();
  });
  it.each([
    { field: "role", extraFields: { role: "admin" } },
    { field: "password", extraFields: { password: "example123" } },
  ])("should return 400 with extra fields", async ({ extraFields }) => {
    const response = await request(app)
      .post("/users/forgot-password")
      .send({ email: "forgotpasswordtest@example.com", ...extraFields });
    expect(response.status).toBe(400);
    expect(sendEmail).not.toHaveBeenCalled();

    const user = await User.findOne({
      email: "forgotpasswordtest@example.com",
    }).select("+passwordResetToken");
    expect(user).not.toBeNull();
    expect(user?.passwordResetToken).toBeUndefined();
  });
  it("should return 500 when email service failure", async () => {
    jest
      .mocked(sendEmail)
      .mockRejectedValue(new Error("Email Service Failure"));
    const response = await request(app)
      .post("/users/forgot-password")
      .send({ email: "forgotpasswordtest@example.com" });
    expect(response.status).toBe(500);
    expect(sendEmail).toHaveBeenCalled();

    const user = await User.findOne({
      email: "forgotpasswordtest@example.com",
    }).select("+passwordResetToken +passwordResetExpiresAt");
    expect(user).not.toBeNull();
    expect(user?.passwordResetToken).toBeUndefined();
    expect(user?.passwordResetExpiresAt).toBeUndefined();
  });
  it("should check after success forgot password", async () => {
    jest.mocked(sendEmail).mockResolvedValue({ id: "test-email-id" });
    const response = await request(app)
      .post("/users/forgot-password")
      .send({ email: "forgotpasswordtest@example.com" });
    expect(response.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledWith(
      "forgotpasswordtest@example.com",
      "Reset Your Password - Gaming Library",
      expect.stringContaining("This link expires in 15 minutes"),
    );

    const emailBody = jest.mocked(sendEmail).mock.calls[0]?.[2];

    expect(emailBody).toContain("http://localhost:5173/reset-password?token=");
    expect(emailBody).toContain("This link expires in 15 minutes");
  });
  it("should generate a new reset token for each forgot password request", async () => {
    const firstResponse = await request(app)
      .post("/users/forgot-password")
      .send({ email: "forgotpasswordtest@example.com" });
    expect(firstResponse.status).toBe(200);
    const beforeUser = await User.findOne({
      email: "forgotpasswordtest@example.com",
    }).select("+passwordResetToken");
    const firstToken = beforeUser?.passwordResetToken;
    expect(beforeUser).not.toBeNull();
    expect(firstToken).toBeDefined();
    const secondResponse = await request(app)
      .post("/users/forgot-password")
      .send({ email: "forgotpasswordtest@example.com" });
    expect(secondResponse.status).toBe(200);
    const afterUser = await User.findOne({
      email: "forgotpasswordtest@example.com",
    }).select("+passwordResetToken");
    const secondToken = afterUser?.passwordResetToken;
    expect(afterUser).not.toBeNull();
    expect(secondToken).toBeDefined();
    expect(secondToken).not.toBe(firstToken);
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });
  it("should replace previous reset token with the latest token", async () => {
    const firstResponse = await request(app)
      .post("/users/forgot-password")
      .send({ email: "forgotpasswordtest@example.com" });
    expect(firstResponse.status).toBe(200);
    const beforeUser = await User.findOne({
      email: "forgotpasswordtest@example.com",
    }).select("+passwordResetToken");
    const beforeEmailBody = jest.mocked(sendEmail).mock.calls[0]?.[2];
    const firstMatch = beforeEmailBody?.match(/token=([a-f0-9]{64})/);
    const firstToken = firstMatch?.[1];
    expect(beforeUser).not.toBeNull();
    expect(firstToken).toBeDefined();
    const secondResponse = await request(app)
      .post("/users/forgot-password")
      .send({ email: "forgotpasswordtest@example.com" });
    expect(secondResponse.status).toBe(200);
    const afterUser = await User.findOne({
      email: "forgotpasswordtest@example.com",
    }).select("+passwordResetToken");
    const afterBodyEmail = jest.mocked(sendEmail).mock.calls[1]?.[2];
    const secondMatch = afterBodyEmail?.match(/token=([a-f0-9]{64})/);
    const secondToken = secondMatch?.[1];

    expect(afterUser).not.toBeNull();
    expect(secondToken).toBeDefined();
    expect(secondToken).not.toBe(firstToken);
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(afterUser?.passwordResetToken).toBeDefined();

    const expectedHash = createHash("sha256")
      .update(secondToken!)
      .digest("hex");
    expect(afterUser?.passwordResetToken).toBe(expectedHash);
    expect(afterUser?.passwordResetToken).not.toBe(secondToken);
  });
  it("should return 400 when invalid email format", async () => {
    const firstResponse = await request(app)
      .post("/users/forgot-password")
      .send({ email: "forgotpasswordtest@example.com" });
    expect(firstResponse.status).toBe(200);
    const beforeUser = await User.findOne({
      email: "forgotpasswordtest@example.com",
    }).select("+passwordResetToken +passwordResetExpiresAt");
    const oldToken = beforeUser?.passwordResetToken;
    const oldExpire = beforeUser?.passwordResetExpiresAt;
    expect(beforeUser).not.toBeNull();
    expect(oldToken).toBeDefined();
    expect(oldExpire).toBeInstanceOf(Date);
    expect(oldExpire!.getTime()).toBeGreaterThan(Date.now());
    const emailCallCount = jest.mocked(sendEmail).mock.calls.length;
    const secondResponse = await request(app)
      .post("/users/forgot-password")
      .send({ email: "Invalid-format" });
    expect(secondResponse.status).toBe(400);
    const afterUser = await User.findOne({
      email: "forgotpasswordtest@example.com",
    }).select("+passwordResetToken +passwordResetExpiresAt");
    expect(afterUser).not.toBeNull();
    expect(afterUser?.passwordResetToken).toBe(oldToken);
    expect(afterUser?.passwordResetExpiresAt?.getTime()).toBe(
      oldExpire?.getTime(),
    );

    expect(sendEmail).toHaveBeenCalledTimes(emailCallCount);
  });
  it("should trim and lowercase email", async () => {
    const response = await request(app)
      .post("/users/forgot-password")
      .send({ email: " FORGOTPASSWORDTEST@EXAMPLE.COM " });

    expect(response.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledWith(
      "forgotpasswordtest@example.com",
      expect.any(String),
      expect.any(String),
    );
  });
  afterAll(async () => {
    await User.deleteOne({ email: "forgotpasswordtest@example.com" });
  });
});

describe("POST /users/reset-password", () => {
  let token: string;

  beforeEach(async () => {
    await User.deleteMany({ email: "resetpasswordtest@example.com" });
    const hashedPassword = await hashPassword("testpassword123");

    const user = await User.create({
      userName: "Reset Test User",
      email: "resetpasswordtest@example.com",
      password: hashedPassword,
      tokenVersion: 0,
    });
    token = crypto.randomBytes(32).toString("hex");
    const hashedResetToken = hashResetToken(token);

    user.passwordResetToken = hashedResetToken;
    user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await user.save();
  });
  it("should reset password successfully", async () => {
    const response = await request(app)
      .post("/users/reset-password")
      .send({ token: token, newPassword: "testpasswd123" });
    expect(response.status).toBe(200);
    expect(response.body.message).toBe(
      "password reset successfully,please log in again",
    );
    const user = await User.findOne({
      email: "resetpasswordtest@example.com",
    }).select(
      "+password +passwordResetToken +passwordResetExpiresAt +refreshToken +refreshTokenExpiresAt +tokenVersion",
    );
    expect(user).not.toBeNull();
    expect(user?.password).toBeDefined();
    const isPasswordmatched = await comparePassword(
      "testpasswd123",
      user!.password!,
    );

    expect(isPasswordmatched).toBe(true);
    expect(user?.passwordResetToken).toBeUndefined();
    expect(user?.passwordResetExpiresAt).toBeUndefined();
    expect(user?.tokenVersion).toBe(1);
    expect(user?.refreshToken).toBeUndefined();
    expect(user?.refreshTokenExpiresAt).toBeUndefined();
  });
  it("should return 401 for invalid reset token", async () => {
    const response = await request(app)
      .post("/users/reset-password")
      .send({ token: "Invalid-token", newPassword: "testpasswd123" });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired reset token");
    const user = await User.findOne({
      email: "resetpasswordtest@example.com",
    }).select("+password +passwordResetToken");
    expect(user).not.toBeNull();
    const isPasswordMatch = await comparePassword(
      "testpassword123",
      user!.password,
    );

    expect(isPasswordMatch).toBe(true);
    expect(user?.passwordResetToken).toBe(hashResetToken(token));
  });
  it("should return 401 for expired reset token", async () => {
    const user = await User.findOne({
      email: "resetpasswordtest@example.com",
    }).select("+password +passwordResetExpiresAt");
    expect(user).not.toBeNull();
    user!.passwordResetExpiresAt = new Date(Date.now() - 24 * 60 * 60 * 1000);

    await user!.save();
    const response = await request(app)
      .post("/users/reset-password")
      .send({ token: token, newPassword: "testpasswd123" });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired reset token");

    const isPasswordMatch = await comparePassword(
      "testpassword123",
      user!.password,
    );
    expect(isPasswordMatch).toBe(true);
  });
  it("should return 400 when reset token is missing", async () => {
    const response = await request(app)
      .post("/users/reset-password")
      .send({ newPassword: "testpass123" });
    expect(response.status).toBe(400);
    const user = await User.findOne({
      email: "resetpasswordtest@example.com",
    }).select("+password +passwordResetToken");
    expect(user).not.toBeNull();
    const isPasswordMatch = await comparePassword(
      "testpassword123",
      user!.password,
    );
    expect(isPasswordMatch).toBe(true);
    expect(user?.passwordResetToken).toBe(hashResetToken(token));
  });
  it("should return 400 when new password is missing", async () => {
    const response = await request(app)
      .post("/users/reset-password")
      .send({ token: token });
    expect(response.status).toBe(400);
    const user = await User.findOne({
      email: "resetpasswordtest@example.com",
    }).select("+password +passwordResetToken");
    expect(user).not.toBeNull();
    const isPasswordMatch = await comparePassword(
      "testpassword123",
      user!.password,
    );
    expect(isPasswordMatch).toBe(true);
    expect(user?.passwordResetToken).toBe(hashResetToken(token));
  });
  it("should return 400 when short new password", async () => {
    const response = await request(app)
      .post("/users/reset-password")
      .send({ token: token, newPassword: "test2" });
    expect(response.status).toBe(400);
    const user = await User.findOne({
      email: "resetpasswordtest@example.com",
    }).select("+password +passwordResetToken");
    expect(user).not.toBeNull();
    const isPasswordMatch = await comparePassword(
      "testpassword123",
      user!.password,
    );
    expect(isPasswordMatch).toBe(true);
    expect(user?.passwordResetToken).toBe(hashResetToken(token));
  });
  it("should return 400 for extra fields", async () => {
    const response = await request(app)
      .post("/users/reset-password")
      .send({ token: token, newPassword: "testpass22", role: "user" });
    expect(response.status).toBe(400);
    const user = await User.findOne({
      email: "resetpasswordtest@example.com",
    }).select("+password +passwordResetToken");
    expect(user).not.toBeNull();
    const isPasswordMatch = await comparePassword(
      "testpassword123",
      user!.password,
    );
    expect(isPasswordMatch).toBe(true);
    expect(user?.passwordResetToken).toBe(hashResetToken(token));
  });
  it("should return 400 for empty request body", async () => {
    const response = await request(app).post("/users/reset-password").send({});
    expect(response.status).toBe(400);
    const user = await User.findOne({
      email: "resetpasswordtest@example.com",
    }).select("+password +passwordResetToken");
    expect(user).not.toBeNull();
    const isPasswordMatch = await comparePassword(
      "testpassword123",
      user!.password,
    );
    expect(isPasswordMatch).toBe(true);
    expect(user?.passwordResetToken).toBe(hashResetToken(token));
  });
  it("should revoke existing refresh token after password reset", async () => {
    const user = await User.findOne({
      email: "resetpasswordtest@example.com",
    }).select("+password +refreshToken +refreshTokenExpiresAt tokenVersion");
    expect(user).not.toBeNull();
    const refreshToken = generateRefreshToken(
      user!.id,
      user!.role,
      user!.tokenVersion,
    );
    user!.refreshToken = hashResetToken(refreshToken);
    user!.refreshTokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user!.save();
    const response = await request(app)
      .post("/users/reset-password")
      .send({ token: token, newPassword: "testpass123" });
    expect(response.status).toBe(200);
    const updateUser = await User.findOne({
      email: "resetpasswordtest@example.com",
    }).select("+password +refreshToken +refreshTokenExpiresAt +tokenVersion");
    expect(updateUser).not.toBeNull();
    expect(updateUser?.tokenVersion).toBe(1);
    expect(updateUser?.refreshToken).toBeUndefined();
    expect(updateUser?.refreshTokenExpiresAt).toBeUndefined();
  });
  it("should clear refresh token cookie after password reset", async () => {
    const response = await request(app)
      .post("/users/reset-password")
      .send({ token: token, newPassword: "testpass123" });
    expect(response.status).toBe(200);

    const setCookieHeader = response.headers["set-cookie"];

    const cookies = Array.isArray(setCookieHeader)
      ? setCookieHeader
      : [setCookieHeader ?? ""];

    const refreshClearCookie = cookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );
    expect(refreshClearCookie).toBeDefined();
    expect(refreshClearCookie).toContain("Expires=");
    expect(refreshClearCookie).toContain("Path=/");
    expect(refreshClearCookie).toContain("HttpOnly");
    expect(refreshClearCookie).not.toContain("Secure");
    expect(refreshClearCookie).not.toContain("SameSite=Strict");
  });

  it("should allow only one concurrent password reset request", async () => {
    const responses = await Promise.all([
      request(app)
        .post("/users/reset-password")
        .send({ token, newPassword: "firstpassword123" }),

      request(app)
        .post("/users/reset-password")
        .send({ token, newPassword: "secondpassword123" }),
    ]);

    const statuses = responses.map((response) => response.status).sort();

    expect(statuses).toEqual([200, 401]);

    const user = await User.findOne({
      email: "resetpasswordtest@example.com",
    }).select("+password +passwordResetToken +tokenVersion");

    expect(user).not.toBeNull();
    expect(user?.tokenVersion).toBe(1);
    expect(user?.passwordResetToken).toBeUndefined();

    const firstPasswordMatches = await comparePassword(
      "firstpassword123",
      user!.password,
    );

    const secondPasswordMatches = await comparePassword(
      "secondpassword123",
      user!.password,
    );

    expect(firstPasswordMatches || secondPasswordMatches).toBe(true);

    expect(firstPasswordMatches && secondPasswordMatches).toBe(false);
  });

  it("should reject reused reset token", async () => {
    const beforeResponse = await request(app)
      .post("/users/reset-password")
      .send({ token: token, newPassword: "testpass123" });
    expect(beforeResponse.status).toBe(200);
    const afterResponse = await request(app)
      .post("/users/reset-password")
      .send({ token: token, newPassword: "newpass123" });
    expect(afterResponse.status).toBe(401);
    const user = await User.findOne({
      email: "resetpasswordtest@example.com",
    }).select("+password");
    expect(user).not.toBeNull();
    expect(await bcrypt.compare("testpass123", user!.password)).toBe(true);
    expect(await bcrypt.compare("testpassword123", user!.password)).toBe(false);
    expect(await bcrypt.compare("newpass123", user!.password)).toBe(false);
  });
  afterAll(async () => {
    await User.deleteMany({ email: "resetpasswordtest@example.com" });
  });
});

describe("POST /users/update-email", () => {
  let token: string;
  let userId: string;
  const testEmails = [
    "updateemailtest@example.com",
    "updateemailtest2@example.com",
    "firstnewemail@example.com",
    "secondnewemail@example.com",
  ];
  beforeEach(async () => {
    jest.mocked(sendEmail).mockResolvedValue({ id: "test-email-id" });
    await User.deleteMany({
      email: {
        $in: testEmails,
      },
    });
    const hashedPassword = await hashPassword("testpassword123");
    const user = await User.create({
      userName: "Update Email Test",
      email: "updateemailtest@example.com",
      password: hashedPassword,
    });
    userId = user.id;
    token = generateToken(user.id, user.role, user.tokenVersion);
    await User.create({
      userName: "Second Email Update",
      email: "updateemailtest2@example.com",
      password: hashedPassword,
    });
  });
  it("should successfully generate email update link", async () => {
    const response = await request(app)
      .post("/users/update-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "afterupdateemail@example.com" });
    expect(response.status).toBe(200);
    expect(response.body.message).toBe(
      "email verification link sent successfully",
    );
    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.pendingEmail).toBe("afterupdateemail@example.com");
    expect(user?.emailVerificationToken).toBeTruthy();
    expect(user?.emailVerificationExpiresAt).toBeInstanceOf(Date);
    expect(user?.emailVerificationExpiresAt?.getTime()).toBeGreaterThan(
      Date.now(),
    );
    expect(user?.email).toBe("updateemailtest@example.com");

    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledWith(
      "afterupdateemail@example.com",
      "verify your new Email - Gaming Library",
      expect.stringContaining("This link expires in 15 minutes."),
    );

    const emailBody = jest.mocked(sendEmail).mock.calls[0]?.[2];
    expect(emailBody).toBeDefined();
    const verificationToken = emailBody?.match(/token=([a-f0-9]{64})/)?.[1];
    expect(verificationToken).toBeDefined();
    expect(user?.emailVerificationToken).not.toBe(verificationToken);
    expect(user?.emailVerificationToken).toBe(
      hashResetToken(verificationToken!),
    );
  });

  it("should invalidate the previous verification token when a new email update is requested", async () => {
    const firstResponse = await request(app)
      .post("/users/update-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "firstnewemail@example.com" });

    expect(firstResponse.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);

    const secondResponse = await request(app)
      .post("/users/update-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "secondnewemail@example.com" });

    expect(secondResponse.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it("should return 400 when use current email", async () => {
    const response = await request(app)
      .post("/users/update-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "updateemailtest@example.com" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("this is your current email");
    expect(sendEmail).not.toHaveBeenCalled();
    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.pendingEmail).toBeUndefined();
    expect(user?.emailVerificationToken).toBeUndefined();
    expect(user?.emailVerificationExpiresAt).toBeUndefined();
  });
  it("should reject when use existing email", async () => {
    const response = await request(app)
      .post("/users/update-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "updateemailtest2@example.com" });
    expect(response.status).toBe(409);
    expect(response.body.message).toBe("email already exist");
    expect(sendEmail).not.toHaveBeenCalled();
    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("updateemailtest@example.com");
    expect(user?.pendingEmail).toBeUndefined();
    expect(user?.emailVerificationToken).toBeUndefined();
    expect(user?.emailVerificationExpiresAt).toBeUndefined();
  });
  it("should reject when no autharization ", async () => {
    const response = await request(app)
      .post("/users/update-email")
      .send({ email: "afterupdateemail@example.com" });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");
    expect(sendEmail).not.toHaveBeenCalled();
    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("updateemailtest@example.com");
    expect(user?.pendingEmail).toBeUndefined();
    expect(user?.emailVerificationToken).toBeUndefined();
    expect(user?.emailVerificationExpiresAt).toBeUndefined();
  });
  it("should reject when invalid token ", async () => {
    const response = await request(app)
      .post("/users/update-email")
      .set("Authorization", "Invalid-Token")
      .send({ email: "afterupdateemail@example.com" });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");
    expect(sendEmail).not.toHaveBeenCalled();
    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("updateemailtest@example.com");
    expect(user?.pendingEmail).toBeUndefined();
    expect(user?.emailVerificationToken).toBeUndefined();
    expect(user?.emailVerificationExpiresAt).toBeUndefined();
  });
  it.each(["Invalid-email", "test@", "@example.com", "", 123])(
    "should return 400 with when invalid email address or empty",
    async (email) => {
      const response = await request(app)
        .post("/users/update-email")
        .set("Authorization", `Bearer ${token}`)
        .send({ email });
      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Invalid email data");
      expect(sendEmail).not.toHaveBeenCalled();
      const user = await User.findById(userId).select(
        "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
      );
      expect(user).not.toBeNull();
      expect(user?.email).toBe("updateemailtest@example.com");
      expect(user?.pendingEmail).toBeUndefined();
      expect(user?.emailVerificationToken).toBeUndefined();
      expect(user?.emailVerificationExpiresAt).toBeUndefined();
    },
  );
  it("should return 400 when empty request body ", async () => {
    const response = await request(app)
      .post("/users/update-email")
      .set("Authorization", `Bearer ${token}`)
      .send();
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid email data");
    expect(sendEmail).not.toHaveBeenCalled();
    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("updateemailtest@example.com");
    expect(user?.pendingEmail).toBeUndefined();
    expect(user?.emailVerificationToken).toBeUndefined();
    expect(user?.emailVerificationExpiresAt).toBeUndefined();
  });
  it("should return 400 for extra field ", async () => {
    const response = await request(app)
      .post("/users/update-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "useemailtest@example.com", role: "admin" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid email data");
    expect(sendEmail).not.toHaveBeenCalled();
    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("updateemailtest@example.com");
    expect(user?.pendingEmail).toBeUndefined();
    expect(user?.emailVerificationToken).toBeUndefined();
    expect(user?.emailVerificationExpiresAt).toBeUndefined();
  });
  it("should clear verification data when email sending fails", async () => {
    jest
      .mocked(sendEmail)
      .mockRejectedValueOnce(new Error("Email delivery failed"));

    const response = await request(app)
      .post("/users/update-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "afterupdateemail@example.com" });

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("something went wrong");

    expect(sendEmail).toHaveBeenCalledTimes(1);

    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );

    expect(user).not.toBeNull();
    expect(user?.email).toBe("updateemailtest@example.com");
    expect(user?.pendingEmail).toBeUndefined();
    expect(user?.emailVerificationToken).toBeUndefined();
    expect(user?.emailVerificationExpiresAt).toBeUndefined();
  });
  it("should reject old verification token and accept the latest token", async () => {
    const firstResponse = await request(app)
      .post("/users/update-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "firstnewemail@example.com" });

    const firstEmailBody = jest.mocked(sendEmail).mock.calls[0]?.[2];
    const firstToken = firstEmailBody?.match(/token=([a-f0-9]{64})/)?.[1];

    expect(firstResponse.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);

    expect(firstToken).toBeDefined();

    const secondResponse = await request(app)
      .post("/users/update-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "secondnewemail@example.com" });
    const secondEmailBody = jest.mocked(sendEmail).mock.calls[1]?.[2];
    const secondToken = secondEmailBody?.match(/token=([a-f0-9]{64})/)?.[1];

    expect(secondResponse.status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(secondToken).toBeDefined();
    expect(firstToken).not.toBe(secondToken);
    const oldTokenResponse = await request(app)
      .post("/users/verify-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ token: firstToken });

    expect(oldTokenResponse.status).toBe(401);
    expect(oldTokenResponse.body.message).toBe(
      "Invalid or expired verification token",
    );
    const latestTokenResponse = await request(app)
      .post("/users/verify-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ token: secondToken });

    expect(latestTokenResponse.status).toBe(200);
    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );

    expect(user).not.toBeNull();
    expect(user?.email).toBe("secondnewemail@example.com");
    expect(user?.emailVerificationToken).toBeUndefined();
    expect(user?.emailVerificationExpiresAt).toBeUndefined();
    expect(user?.pendingEmail).toBeUndefined();
  });

  it("should handle concurrent email update requests", async () => {
    const responses = await Promise.all([
      request(app)
        .post("/users/update-email")
        .set("Authorization", `Bearer ${token}`)
        .send({ email: "concurrent1@example.com" }),

      request(app)
        .post("/users/update-email")
        .set("Authorization", `Bearer ${token}`)
        .send({ email: "concurrent2@example.com" }),
    ]);

    expect(responses.every((response) => response.status === 200)).toBe(true);

    expect(sendEmail).toHaveBeenCalledTimes(2);

    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );

    expect(user).not.toBeNull();
    expect(["concurrent1@example.com", "concurrent2@example.com"]).toContain(
      user?.pendingEmail,
    );
    expect(user?.emailVerificationToken).toBeTruthy();
    expect(user?.emailVerificationExpiresAt).toBeInstanceOf(Date);
  });

  it("should not delete the latest token when an older email request fails", async () => {
    let rejectFirstEmail!: (error: Error) => void;
    let notifyFirstEmailStarted!: () => void;

    const firstEmailStarted = new Promise<void>((resolve) => {
      notifyFirstEmailStarted = resolve;
    });

    jest
      .mocked(sendEmail)
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectFirstEmail = reject;
            notifyFirstEmailStarted();
          }),
      )
      .mockResolvedValueOnce({ id: "second-email-id" });

    const firstRequest = request(app)
      .post("/users/update-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "firstemail@example.com" })
      .then((response) => response);

    await firstEmailStarted;

    const secondResponse = await request(app)
      .post("/users/update-email")
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "secondemail@example.com" });

    expect(secondResponse.status).toBe(200);

    rejectFirstEmail(new Error("First email delivery failed"));

    const firstResponse = await firstRequest;

    expect(firstResponse.status).toBe(500);

    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );

    expect(user).not.toBeNull();
    expect(user?.pendingEmail).toBe("secondemail@example.com");

    const secondEmailBody = jest.mocked(sendEmail).mock.calls[1]?.[2];
    const secondToken = secondEmailBody?.match(/token=([a-f0-9]{64})/)?.[1];

    expect(secondToken).toBeDefined();
    expect(user?.emailVerificationToken).toBe(hashResetToken(secondToken!));
    expect(user?.emailVerificationExpiresAt).toBeInstanceOf(Date);
  });

  afterAll(async () => {
    await User.deleteMany({
      email: {
        $in: testEmails,
      },
    });
  });
});

describe("POST /users/verify-email", () => {
  let userToken: string;
  let userId: string;
  let rawVerificationToken: string;
  let hashedVerificationToken: string;
  let secondUserToken: string;
  let secondUserId: string;
  let rawVerificationSecondToken: string;
  let hashedVerificationSecondToken: string;
  let thirdUserToken: string;
  let thirdUserId: string;
  let rawVerificationThirdToken: string;
  let hashedVerificationThirdToken: string;
  beforeEach(async () => {
    await User.deleteMany({
      email: {
        $in: [
          "verifyemailtest@example.com",
          "verifyemailtest2@example.com",
          "verifyemailtest3@example.com",
          "newverifyemail@example.com",
        ],
      },
    });

    const hashedPassword = await hashPassword("testpassword123");

    const user = await User.create({
      userName: "Verify Email Test",
      email: "verifyemailtest@example.com",
      password: hashedPassword,
    });
    rawVerificationToken = crypto.randomBytes(32).toString("hex");

    hashedVerificationToken = hashResetToken(rawVerificationToken);
    user.pendingEmail = "newverifyemail@example.com";
    user.emailVerificationToken = hashedVerificationToken;
    user.emailVerificationExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();
    userId = user.id;
    userToken = generateToken(user.id, user.role, user.tokenVersion);
    const secondUser = await User.create({
      userName: "Verify Email Second Test",
      email: "verifyemailtest2@example.com",
      password: hashedPassword,
    });
    rawVerificationSecondToken = crypto.randomBytes(32).toString("hex");

    hashedVerificationSecondToken = hashResetToken(rawVerificationSecondToken);

    secondUser.emailVerificationToken = hashedVerificationSecondToken;
    secondUser.emailVerificationExpiresAt = new Date(
      Date.now() + 15 * 60 * 1000,
    );
    await secondUser.save();
    secondUserId = secondUser.id;
    secondUserToken = generateToken(
      secondUser.id,
      secondUser.role,
      secondUser.tokenVersion,
    );
    const thirdUser = await User.create({
      userName: "Verify Email Third Test",
      email: "verifyemailtest3@example.com",
      password: hashedPassword,
    });
    rawVerificationThirdToken = crypto.randomBytes(32).toString("hex");

    hashedVerificationThirdToken = hashResetToken(rawVerificationThirdToken);
    thirdUser.pendingEmail = "verifyemailtest@example.com";
    thirdUser.emailVerificationToken = hashedVerificationThirdToken;
    thirdUser.emailVerificationExpiresAt = new Date(
      Date.now() + 15 * 60 * 1000,
    );
    await thirdUser.save();
    thirdUserId = thirdUser.id;
    thirdUserToken = generateToken(
      thirdUser.id,
      thirdUser.role,
      thirdUser.tokenVersion,
    );
  });
  it("should email verify successfully", async () => {
    const response = await request(app)
      .post("/users/verify-email")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ token: rawVerificationToken });
    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Email verified successfully");
    expect(response.body.data.email).toBe("newverifyemail@example.com");
    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("newverifyemail@example.com");
    expect(user?.emailVerificationToken).toBeUndefined();
    expect(user?.emailVerificationExpiresAt).toBeUndefined();
    expect(user?.pendingEmail).toBeUndefined();
  });
  it("should reject when invalid verification token", async () => {
    const response = await request(app)
      .post("/users/verify-email")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ token: "Invalid-Verification-Token" });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired verification token");

    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("verifyemailtest@example.com");
    expect(user?.email).not.toBe("newverifyemail@example.com");
    expect(user?.emailVerificationToken).toBeDefined();
    expect(user?.emailVerificationExpiresAt).toBeDefined();
    expect(user?.pendingEmail).toBeDefined();
    expect(user?.pendingEmail).toBe("newverifyemail@example.com");
  });
  it("should reject when verification token expired", async () => {
    await User.findByIdAndUpdate(userId, {
      emailVerificationExpiresAt: new Date(Date.now() - 1000),
    });
    const response = await request(app)
      .post("/users/verify-email")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ token: rawVerificationToken });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired verification token");

    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("verifyemailtest@example.com");
    expect(user?.email).not.toBe("newverifyemail@example.com");
    expect(user?.emailVerificationToken).toBeDefined();
    expect(user?.emailVerificationExpiresAt).toBeDefined();
    expect(user?.pendingEmail).toBeDefined();
    expect(user?.pendingEmail).toBe("newverifyemail@example.com");
  });
  it("should return 400 when verification token is missing", async () => {
    const response = await request(app)
      .post("/users/verify-email")
      .set("Authorization", `Bearer ${userToken}`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid verification data");

    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("verifyemailtest@example.com");
    expect(user?.email).not.toBe("newverifyemail@example.com");
    expect(user?.emailVerificationToken).toBeDefined();
    expect(user?.emailVerificationExpiresAt).toBeDefined();
    expect(user?.pendingEmail).toBeDefined();
    expect(user?.pendingEmail).toBe("newverifyemail@example.com");
  });
  it("should return 400 when request body is empty", async () => {
    const response = await request(app)
      .post("/users/verify-email")
      .set("Authorization", `Bearer ${userToken}`)
      .send();

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid verification data");

    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("verifyemailtest@example.com");
    expect(user?.email).not.toBe("newverifyemail@example.com");
    expect(user?.emailVerificationToken).toBeDefined();
    expect(user?.emailVerificationExpiresAt).toBeDefined();
    expect(user?.pendingEmail).toBeDefined();
    expect(user?.pendingEmail).toBe("newverifyemail@example.com");
  });
  it.each(["", 123, null, true])(
    "should return 400 invalid or missing verification token",
    async (token) => {
      const response = await request(app)
        .post("/users/verify-email")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ token });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe("Invalid verification data");

      const user = await User.findById(userId).select(
        "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
      );
      expect(user).not.toBeNull();
      expect(user?.email).toBe("verifyemailtest@example.com");
      expect(user?.email).not.toBe("newverifyemail@example.com");
      expect(user?.emailVerificationToken).toBeDefined();
      expect(user?.emailVerificationExpiresAt).toBeDefined();
      expect(user?.pendingEmail).toBeDefined();
      expect(user?.pendingEmail).toBe("newverifyemail@example.com");
    },
  );
  it("should return 400 for extra field", async () => {
    const response = await request(app)
      .post("/users/verify-email")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ token: rawVerificationToken, role: "user" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid verification data");

    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("verifyemailtest@example.com");
    expect(user?.email).not.toBe("newverifyemail@example.com");
    expect(user?.emailVerificationToken).toBeDefined();
    expect(user?.emailVerificationExpiresAt).toBeDefined();
    expect(user?.pendingEmail).toBeDefined();
    expect(user?.pendingEmail).toBe("newverifyemail@example.com");
  });
  it("should return 400 when pending email is missing", async () => {
    const response = await request(app)
      .post("/users/verify-email")
      .set("Authorization", `Bearer ${secondUserToken}`)
      .send({ token: rawVerificationSecondToken });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Pending email not found");

    const user = await User.findById(secondUserId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("verifyemailtest2@example.com");
    expect(user?.emailVerificationToken).toBeDefined();
    expect(user?.emailVerificationExpiresAt).toBeDefined();
    expect(user?.pendingEmail).not.toBeDefined();
  });
  it("should reject for existing email address", async () => {
    const response = await request(app)
      .post("/users/verify-email")
      .set("Authorization", `Bearer ${thirdUserToken}`)
      .send({ token: rawVerificationThirdToken });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("email already exist");

    const user = await User.findById(thirdUserId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("verifyemailtest3@example.com");
    expect(user?.emailVerificationToken).toBeDefined();
    expect(user?.emailVerificationExpiresAt).toBeDefined();
    expect(user?.pendingEmail).toBeDefined();
  });
  it("should reject when authorization header is missing", async () => {
    const response = await request(app)
      .post("/users/verify-email")
      .send({ token: rawVerificationToken });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");

    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("verifyemailtest@example.com");
    expect(user?.emailVerificationToken).toBeDefined();
    expect(user?.emailVerificationExpiresAt).toBeDefined();
    expect(user?.pendingEmail).toBeDefined();
  });
  it("should reject for invalid token", async () => {
    const response = await request(app)
      .post("/users/verify-email")
      .set("Authorization", "Invalid-token")
      .send({ token: rawVerificationToken });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");

    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    expect(user).not.toBeNull();
    expect(user?.email).toBe("verifyemailtest@example.com");
    expect(user?.emailVerificationToken).toBeDefined();
    expect(user?.emailVerificationExpiresAt).toBeDefined();
    expect(user?.pendingEmail).toBeDefined();
  });

  it("should allow only one concurrent email verification request", async () => {
    const responses = await Promise.all([
      request(app)
        .post("/users/verify-email")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ token: rawVerificationToken }),

      request(app)
        .post("/users/verify-email")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ token: rawVerificationToken }),
    ]);

    const statuses = responses.map((response) => response.status).sort();

    expect(statuses).toEqual([200, 401]);

    const user = await User.findById(userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );

    expect(user).not.toBeNull();
    expect(user?.email).toBe("newverifyemail@example.com");
    expect(user?.emailVerificationToken).toBeUndefined();
    expect(user?.emailVerificationExpiresAt).toBeUndefined();
    expect(user?.pendingEmail).toBeUndefined();
  });

  it("should reject when verification token is reused", async () => {
    const beforeResponse = await request(app)
      .post("/users/verify-email")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ token: rawVerificationToken });

    expect(beforeResponse.status).toBe(200);
    expect(beforeResponse.body.message).toBe("Email verified successfully");
    const updatedUser = await User.findById(userId).select("+tokenVersion");

    const newUserToken = generateToken(
      updatedUser!.id,
      updatedUser!.role,
      updatedUser!.tokenVersion,
    );
    const response = await request(app)
      .post("/users/verify-email")
      .set("Authorization", `Bearer ${newUserToken}`)
      .send({ token: rawVerificationToken });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired verification token");
  });
  afterEach(async () => {
    await User.deleteMany({
      email: {
        $in: [
          "verifyemailtest@example.com",
          "verifyemailtest2@example.com",
          "verifyemailtest3@example.com",
          "newverifyemail@example.com",
        ],
      },
    });
  });
});

describe("GET /users/me", () => {
  let userId: string;
  let userToken: string;

  beforeEach(async () => {
    await User.deleteMany({ email: "userprofiletest@example.com" });

    const hashedPassword = await hashPassword("testpassword123");

    const user = await User.create({
      userName: "Test User Profile",
      email: "userprofiletest@example.com",
      password: hashedPassword,
      role: "user",
    });
    userId = user.id;
    userToken = generateToken(user.id, user.role, user.tokenVersion);
  });
  it("should allow user to get their profile", async () => {
    const response = await request(app)
      .get("/users/me")
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("User data fetch successfully");
    expect(response.body.data._id).toBe(userId);
    expect(response.body.data.userName).toBe("Test User Profile");
    expect(response.body.data.email).toBe("userprofiletest@example.com");
    expect(response.body.data.role).toBe("user");
    expect(response.body.data.createdAt).toBeDefined();
    expect(response.body.data.updatedAt).toBeDefined();
    expect(response.body.data.password).toBeUndefined();
    expect(response.body.data.refreshToken).toBeUndefined();
    expect(response.body.data.refreshTokenExpiresAt).toBeUndefined();
    expect(response.body.data.emailVerificationExpiresAt).toBeUndefined();
    expect(response.body.data.emailVerificationToken).toBeUndefined();
    expect(response.body.data.tokenVersion).toBeUndefined();
    expect(response.body.data.passwordResetToken).toBeUndefined();
    expect(response.body.data.passwordResetExpiresAt).toBeUndefined();
    expect(response.body.data.pendingEmail).toBeUndefined();
  });
  it("should reject for invalid token", async () => {
    const response = await request(app)
      .get("/users/me")
      .set("Authorization", "Invalid-Token");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");
  });

  it("should reject request without authorization token", async () => {
    const response = await request(app).get("/users/me");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");
  });

  afterAll(async () => {
    await User.deleteMany({ email: "userprofiletest@example.com" });
  });
});

describe("PATCH /users/update", () => {
  let userId: string;
  let userToken: string;

  beforeEach(async () => {
    await User.deleteMany({ email: "userupdatetest@example.com" });

    const hashedPassword = await hashPassword("testpassword123");

    const user = await User.create({
      userName: "Test Update Profile",
      email: "userupdatetest@example.com",
      password: hashedPassword,
      role: "user",
    });
    userId = user.id;
    userToken = generateToken(user.id, user.role, user.tokenVersion);
  });
  it.each(["Test User", " Test User  "])(
    "should get user update successfully",
    async (userName) => {
      const response = await request(app)
        .patch("/users/update")
        .set("Authorization", `Bearer ${userToken}`)
        .send({ userName });
      expect(response.status).toBe(200);
      expect(response.body.data._id).toBe(userId);
      expect(response.body.data.userName).toBe("Test User");
      expect(response.body.data.email).toBe("userupdatetest@example.com");
      expect(response.body.data.role).toBe("user");
      expect(response.body.data.createdAt).toBeDefined();
      expect(response.body.data.updatedAt).toBeDefined();
      expect(response.body.data.password).toBeUndefined();
      expect(response.body.data.refreshToken).toBeUndefined();
      expect(response.body.data.refreshTokenExpiresAt).toBeUndefined();
      expect(response.body.data.emailVerificationToken).toBeUndefined();
      expect(response.body.data.emailVerificationExpiresAt).toBeUndefined();
      expect(response.body.data.tokenVersion).toBeUndefined();
      expect(response.body.data.passwordResetToken).toBeUndefined();
      expect(response.body.data.passwordResetExpiresAt).toBeUndefined();
      expect(response.body.data.pendingEmail).toBeUndefined();
      const user = await User.findOne({ email: "userupdatetest@example.com" });
      expect(user).not.toBeNull();
      expect(user?.userName).toBe("Test User");
    },
  );
  it("should return 400 for single character", async () => {
    const response = await request(app)
      .patch("/users/update")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ userName: "T" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid user data");

    const user = await User.findOne({ email: "userupdatetest@example.com" });
    expect(user).not.toBeNull();
    expect(user?.userName).toBe("Test Update Profile");
  });
  it("should return 400 for empty userName", async () => {
    const response = await request(app)
      .patch("/users/update")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ userName: "" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid user data");
  });
  it("should return 400 for userName in only white space", async () => {
    const response = await request(app)
      .patch("/users/update")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ userName: "  " });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid user data");
  });
  it("should return 400 for missing userName", async () => {
    const response = await request(app)
      .patch("/users/update")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ email: "test@example.com" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid user data");
  });
  it("should return 400 for invalid format", async () => {
    const response = await request(app)
      .patch("/users/update")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ userName: 123 });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid user data");
  });

  it("should return 400 for empty request body", async () => {
    const response = await request(app)
      .patch("/users/update")
      .set("Authorization", `Bearer ${userToken}`)
      .send();
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("At least one field is required");
    const user = await User.findById(userId);

    expect(user).not.toBeNull();
    expect(user?.userName).toBe("Test Update Profile");
  });
  it("should 400 for extra fields ", async () => {
    const response = await request(app)
      .patch("/users/update")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ userName: "user", tokenVersion: 0 });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid user data");
  });
  it("should reject when authorization is missing ", async () => {
    const response = await request(app)
      .patch("/users/update")
      .send({ userName: "user" });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");
  });
  it("should reject when authorization is invalid", async () => {
    const response = await request(app)
      .patch("/users/update")
      .set("Authorization", "Bearer invalid.jwt.token")
      .send({ userName: "user" });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("UnAuthorized token");
  });
  it("should reject extra fields and keep user data unchanged", async () => {
    const response = await request(app)
      .patch("/users/update")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        userName: "user",
        role: "admin",
        email: "attacker@example.com",
        tokenVersion: 999,
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid user data");

    const user = await User.findById(userId).select("+tokenVersion");

    expect(user).not.toBeNull();
    expect(user?.userName).toBe("Test Update Profile");
    expect(user?.role).toBe("user");
    expect(user?.email).toBe("userupdatetest@example.com");
    expect(user?.tokenVersion).toBe(0);
  });
  afterAll(async () => {
    await User.deleteMany({ email: "userupdatetest@example.com" });
  });
});

describe("Delete /users/me", () => {
  let firstUserId: string;
  let firstUserToken: string;

  beforeEach(async () => {
    await User.deleteMany({ email: "userdeletetest@example.com" });

    const hashedPassword = await hashPassword("testpassword123");

    const user = await User.create({
      userName: "Test Delete Profile",
      email: "userdeletetest@example.com",
      password: hashedPassword,
      role: "user",
    });
    firstUserId = user.id;
    firstUserToken = generateToken(user.id, user.role, user.tokenVersion);

    await Game.create({
      title: "Delete Game Test",
      genre: "Action",
      userId: firstUserId,
    });
  });
  it("should delete user and user's games successfully", async () => {
    const response = await request(app)
      .delete("/users/me")
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({ password: "testpassword123" });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("user data delete successfully");
    const user = await User.findOne({ email: "userdeletetest@example.com" });
    expect(user).toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).toBeNull();
  });
  it("should clear cookies after deletion", async () => {
    const response = await request(app)
      .delete("/users/me")
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({ password: "testpassword123" });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("user data delete successfully");
    const setCookiesHeader = response.headers["set-cookie"];
    const cookies = Array.isArray(setCookiesHeader)
      ? setCookiesHeader
      : [setCookiesHeader ?? ""];
    const refreshClearCookie = cookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );
    expect(refreshClearCookie).toBeDefined();
    expect(refreshClearCookie).toContain("Path=/");
    expect(refreshClearCookie).toContain("HttpOnly");
    expect(refreshClearCookie).not.toContain("SameSite=Strict");
    expect(refreshClearCookie).not.toContain("Secure");
    expect(refreshClearCookie).toContain("Expires=");
    const user = await User.findById(firstUserId);
    expect(user).toBeNull();

    const game = await Game.findOne({ userId: firstUserId });
    expect(game).toBeNull();
  });
  it("should reject for incorrect password", async () => {
    const response = await request(app)
      .delete("/users/me")
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({ password: "testpasword123" });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Incorrect password");
    const user = await User.findOne({ email: "userdeletetest@example.com" });
    expect(user).not.toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  it("should return 400 when password is missing", async () => {
    const response = await request(app)
      .delete("/users/me")
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid account deletion data");
    const user = await User.findOne({ email: "userdeletetest@example.com" });
    expect(user).not.toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  it("should return 400 for empty password", async () => {
    const response = await request(app)
      .delete("/users/me")
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({ password: "" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid account deletion data");
    const user = await User.findOne({ email: "userdeletetest@example.com" });
    expect(user).not.toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  it("should return 400 for password invalid data type", async () => {
    const response = await request(app)
      .delete("/users/me")
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({ password: 123 });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid account deletion data");
    const user = await User.findOne({ email: "userdeletetest@example.com" });
    expect(user).not.toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  it("should return 400 for extra fields", async () => {
    const response = await request(app)
      .delete("/users/me")
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({ password: "testpassword123", role: "user" });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid account deletion data");
    const user = await User.findOne({ email: "userdeletetest@example.com" });
    expect(user).not.toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  it("should reject when no authorization", async () => {
    const response = await request(app)
      .delete("/users/me")
      .send({ password: "testpassword123" });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");
    const user = await User.findOne({ email: "userdeletetest@example.com" });
    expect(user).not.toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  it("should reject when invalid jwt token", async () => {
    const response = await request(app)
      .delete("/users/me")
      .set("Authorization", "Bearer invalid.jwt.token")
      .send({ password: "testpassword123" });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("UnAuthorized token");
    const user = await User.findOne({ email: "userdeletetest@example.com" });
    expect(user).not.toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  it("should reject when transaction rollback", async () => {
    jest
      .spyOn(User, "findByIdAndDelete")
      .mockRejectedValueOnce(new Error("User not Deleted"));
    const response = await request(app)
      .delete("/users/me")
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({ password: "testpassword123" });

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("something went wrong");
    const user = await User.findOne({ email: "userdeletetest@example.com" });
    expect(user).toBeDefined();
    expect(user?.email).toBe("userdeletetest@example.com");
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).toBeDefined();
    expect(game?.userId.toString()).toBe(firstUserId);
  });
  it("should rollback when game deletion fails", async () => {
    jest
      .spyOn(Game, "deleteMany")
      .mockRejectedValueOnce(new Error("Game not Deleted"));
    const response = await request(app)
      .delete("/users/me")
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({ password: "testpassword123" });

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("something went wrong");
    const user = await User.findOne({ email: "userdeletetest@example.com" });
    expect(user).toBeDefined();
    expect(user?.email).toBe("userdeletetest@example.com");
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).toBeDefined();
    expect(game?.userId.toString()).toBe(firstUserId);
  });
  it("should reject for whitespace-only password", async () => {
    const response = await request(app)
      .delete("/users/me")
      .set("Authorization", `Bearer ${firstUserToken}`)
      .send({ password: "   " });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Incorrect password");

    const user = await User.findById(firstUserId);
    expect(user).not.toBeNull();

    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await Game.deleteMany({ userId: firstUserId });
    await User.deleteMany({ email: "userdeletetest@example.com" });
  });
});

describe("GET /users", () => {
  let adminToken: string;
  let firstUserToken: string;

  beforeEach(async () => {
    await User.deleteMany({
      email: { $in: ["admintest@example.com", "usertest@example.com"] },
    });

    const hashedPassword = await hashPassword("testpassword123");

    const admin = await User.create({
      userName: "Admin Test",
      email: "admintest@example.com",
      password: hashedPassword,
      role: "admin",
    });

    adminToken = generateToken(admin.id, admin.role, admin.tokenVersion);
    const user = await User.create({
      userName: "First Test User",
      email: "usertest@example.com",
      password: hashedPassword,
      role: "user",
    });

    firstUserToken = generateToken(user.id, user.role, user.tokenVersion);
  });
  it("should admin get users successfully", async () => {
    const response = await request(app)
      .get("/users")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("welcome admin");

    const userCount = await User.countDocuments();

    expect(response.body.data).toHaveLength(userCount);

    const user = response.body.data.find(
      (user: { email: string }) => user.email === "usertest@example.com",
    );

    expect(user).toBeDefined();
    expect(user.userName).toBe("First Test User");
    expect(user.role).toBe("user");
    expect(user.password).toBeUndefined();
    expect(user.refreshToken).toBeUndefined();
    expect(user.emailVerificationToken).toBeUndefined();
    expect(user.tokenVersion).toBeUndefined();
    expect(user.passwordResetToken).toBeUndefined();
    expect(user.passwordResetExpiresAt).toBeUndefined();
    expect(user.refreshTokenExpiresAt).toBeUndefined();
    expect(user.emailVerificationExpiresAt).toBeUndefined();
    expect(user.pendingEmail).toBeUndefined();
  });
  it("should user not allow access get", async () => {
    const response = await request(app)
      .get("/users")
      .set("Authorization", `Bearer ${firstUserToken}`);

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Invalid Admin");
  });
  it("should reject when token is missing", async () => {
    const response = await request(app).get("/users");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");
  });
  it("should reject for invalid token", async () => {
    const response = await request(app)
      .get("/users")
      .set("Authorization", "Invalid-Token");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");
  });
  afterEach(async () => {
    await User.deleteMany({
      email: { $in: ["admintest@example.com", "usertest@example.com"] },
    });
  });
});

describe("DELETE /users/:id", () => {
  let firstUserId: string;
  let adminToken: string;
  let firstUserToken: string;

  beforeEach(async () => {
    await User.deleteMany({
      email: {
        $in: ["admindeletetest@example.com", "firstusertest@example.com"],
      },
    });
    const hashedPassword = await hashPassword("testpassword123");

    const admin = await User.create({
      userName: "Admin Delete Test",
      email: "admindeletetest@example.com",
      password: hashedPassword,
      role: "admin",
    });

    adminToken = generateToken(admin.id, admin.role, admin.tokenVersion);
    const user = await User.create({
      userName: "Test Delete User",
      email: "firstusertest@example.com",
      password: hashedPassword,
      role: "user",
    });
    firstUserId = user.id;
    firstUserToken = generateToken(user.id, user.role, user.tokenVersion);

    await Game.create({
      title: "Delete Game Test",
      genre: "Action",
      userId: firstUserId,
    });
  });
  it("should admin delete user and user's game successfully", async () => {
    const response = await request(app)
      .delete(`/users/${firstUserId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("user deleted successfully");
    const user = await User.findOne({ email: "firstusertest@example.com" });
    expect(user).toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).toBeNull();
    const adminUser = await User.findOne({
      email: "admindeletetest@example.com",
    });

    expect(adminUser).not.toBeNull();
  });
  it("should reject when normal user attempts to delete another user", async () => {
    const response = await request(app)
      .delete(`/users/${firstUserId}`)
      .set("Authorization", `Bearer ${firstUserToken}`);

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Invalid Admin");
    const user = await User.findOne({ email: "firstusertest@example.com" });
    expect(user).not.toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  it("should reject when token is missing", async () => {
    const response = await request(app).delete(`/users/${firstUserId}`);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid token");
    const user = await User.findOne({ email: "firstusertest@example.com" });
    expect(user).not.toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  it("should reject for invalid token", async () => {
    const response = await request(app)
      .delete(`/users/${firstUserId}`)
      .set("Authorization", "Bearer invalid.jwt.token");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("UnAuthorized token");
    const user = await User.findOne({ email: "firstusertest@example.com" });
    expect(user).not.toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  it("should return 400 when use invalid userId", async () => {
    const response = await request(app)
      .delete("/users/invalid-userId")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid user id");
    const user = await User.findOne({ email: "firstusertest@example.com" });
    expect(user).not.toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  it("should return 404 when user not found", async () => {
    const existingUser = new mongoose.Types.ObjectId().toString();
    const response = await request(app)
      .delete(`/users/${existingUser}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("User not found");
    const user = await User.findOne({ email: "firstusertest@example.com" });
    expect(user).not.toBeNull();
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
  });
  it("should reject when transaction rollback", async () => {
    jest
      .spyOn(User, "findByIdAndDelete")
      .mockRejectedValueOnce(new Error("User not found"));

    const response = await request(app)
      .delete(`/users/${firstUserId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("something went wrong");
    const user = await User.findOne({ email: "firstusertest@example.com" });
    expect(user).not.toBeNull();
    expect(user?.email).toBe("firstusertest@example.com");
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
    expect(game?.userId.toString()).toBe(firstUserId);
  });
  it("should rollback when game deletion fails", async () => {
    const deleteManySpy = jest
      .spyOn(Game, "deleteMany")
      .mockRejectedValueOnce(new Error("User not found"));

    const response = await request(app)
      .delete(`/users/${firstUserId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("something went wrong");
    expect(deleteManySpy).toHaveBeenCalled();
    const user = await User.findOne({ email: "firstusertest@example.com" });
    expect(user).not.toBeNull();
    expect(user?.email).toBe("firstusertest@example.com");
    const game = await Game.findOne({ userId: firstUserId });
    expect(game).not.toBeNull();
    expect(game?.userId.toString()).toBe(firstUserId);
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await Game.deleteMany({ userId: firstUserId });
    await User.deleteMany({
      email: {
        $in: ["admindeletetest@example.com", "firstusertest@example.com"],
      },
    });
  });
});

describe("Register Rate Limiter Integration", () => {
  it("should return 429 after 5 registration requests in production", async () => {
    const testApp = createProductionRegisterApp();

    for (let i = 0; i < 5; i++) {
      const response = await request(testApp).post("/register");

      expect(response.status).toBe(200);
    }
    const response = await request(testApp).post("/register");

    expect(response.status).toBe(429);
  });
});
describe("Login Rate Limiter Integration", () => {
  it("should return 429 after 5 login requests in production", async () => {
    const testApp = createProductionLoginApp();

    for (let i = 0; i < 5; i++) {
      const response = await request(testApp)
        .post("/login")
        .send({ email: "test@example.com", password: "wrongpassword" });
      expect(response.status).toBe(200);
    }
    const response = await request(testApp)
      .post("/login")
      .send({ email: "test@example.com", password: "wrongpassword" });
    expect(response.status).toBe(429);
  });
});
