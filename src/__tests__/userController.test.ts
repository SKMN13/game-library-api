import { Request, Response, NextFunction } from "express";
import { User } from "../models/userModels";
import {
  getUsers,
  logoutUser,
  changePassword,
  getMyProfile,
  updateMyProfile,
  deleteMyAccount,
  requestEmailUpdate,
  deleteUsers,
} from "../controllers/userController";
import mongoose from "mongoose";

describe("logoutUser Controller", () => {
  it("should return 404 when user not found", async () => {
    const selectMock = jest.fn().mockResolvedValue(null);

    jest.spyOn(User, "findById").mockReturnValue({
      select: selectMock,
    } as never);

    const req = { userId: "test-user-id" } as Request;

    const res = {} as Response;

    const next = jest.fn() as NextFunction;

    await logoutUser(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "User not found",
        statusCode: 404,
      }),
    );
  });
  it("should pass error to next when save fails", async () => {
    const mockUser = {
      tokenVersion: 0,
      refreshToken: "hashed-token",
      refreshTokenExpiresAt: new Date(),
      save: jest.fn().mockRejectedValue(new Error("Database save failed")),
    };

    jest.spyOn(User, "findById").mockReturnValue({
      select: jest.fn().mockResolvedValue(mockUser),
    } as never);

    const req = { userId: "test-user-id" } as Request;
    const res = {
      clearCookie: jest.fn(),
    } as unknown as Response;
    const next = jest.fn() as NextFunction;

    await logoutUser(req, res, next);

    expect(mockUser.save).toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Database save failed" }),
    );
    expect(res.clearCookie).not.toHaveBeenCalled();
  });
  afterEach(async () => {
    jest.restoreAllMocks();
  });
});

describe("changePassword Controller", () => {
  it("should return 404 when user not found", async () => {
    const selectMock = jest.fn().mockResolvedValue(null);

    jest.spyOn(User, "findById").mockReturnValue({
      select: selectMock,
    } as never);

    const req = {
      userId: "test-user-id",
      body: {
        currentPassword: "oldpassword123",
        newPassword: "newpassword123",
      },
    } as Request;

    const res = {} as Response;

    const next = jest.fn() as NextFunction;

    await changePassword(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "User not found",
        statusCode: 404,
      }),
    );
  });
  afterEach(async () => {
    jest.restoreAllMocks();
  });
});

describe("getMyProfile Controller", () => {
  it("should return 404 when user not found", async () => {
    jest.spyOn(User, "findById").mockResolvedValue(null);

    const req = { userId: "test-user-id" } as Request;

    const res = {} as Response;

    const next = jest.fn() as NextFunction;

    await getMyProfile(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "User not found",
        statusCode: 404,
      }),
    );
    expect(User.findById).toHaveBeenCalledWith("test-user-id");
  });
  it("should reject send error message", async () => {
    jest
      .spyOn(User, "findById")
      .mockRejectedValueOnce(new Error("Database error"));

    const req = { userId: "user-test-id" } as Request;
    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    await getMyProfile(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Database error" }),
    );
  });
  afterEach(async () => {
    jest.restoreAllMocks();
  });
});

describe("getUsers Controller", () => {
  it("should reject send error message", async () => {
    jest.spyOn(User, "find").mockReturnValueOnce({
      select: jest.fn().mockRejectedValueOnce(new Error("Database error")),
    } as any);
    const req = { userId: "test-user-id" } as Request;
    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    await getUsers(req, res, next);
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Database error" }),
    );
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
});

describe("updateMyProfile controller", () => {
  it("should return 404 when user not found", async () => {
    jest.spyOn(User, "findById").mockResolvedValue(null);

    const req = {
      userId: "test-user-id",
      body: { userName: "newtest123" },
    } as Request;

    const res = {} as Response;

    const next = jest.fn() as NextFunction;

    await updateMyProfile(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ message: "User not found", statusCode: 404 }),
    );
    expect(next).toHaveBeenCalledTimes(1);
  });
  it("should pass error to next when save fails", async () => {
    const mockUser = {
      id: "test-user-id",
      userName: "Old User",
      email: "test@example.com",
      role: "user",
      save: jest.fn().mockRejectedValue(new Error("Database save failed")),
    };

    jest.spyOn(User, "findById").mockResolvedValue(mockUser as any);

    const req = {
      userId: "test-user-id",
      body: { userName: "New User" },
    } as Request;

    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    await updateMyProfile(req, res, next);

    expect(mockUser.save).toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Database save failed" }),
    );
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
});

describe("deleteMyAccount Controller", () => {
  it("should return 404 when user not found", async () => {
    const sessionMock = jest.fn().mockResolvedValue(null);

    const selectMock = jest.fn().mockReturnValue({
      session: sessionMock,
    });

    jest.spyOn(User, "findById").mockReturnValue({
      select: selectMock,
    } as never);

    const req = {
      userId: "test-user-id",
      body: { password: "deletetest123" },
    } as Request;

    const res = {} as Response;

    const next = jest.fn() as NextFunction;

    await deleteMyAccount(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "User not found",
        statusCode: 404,
      }),
    );
  });
  it("should handle abort transaction failure", async () => {
    const originalError = new Error("User not deleted");

    const fakeSession = {
      startTransaction: jest.fn(),
      inTransaction: jest.fn().mockReturnValue(true),
      abortTransaction: jest.fn().mockRejectedValue(new Error("Abort failed")),
      commitTransaction: jest.fn(),
      endSession: jest.fn().mockResolvedValue(undefined),
    };

    jest
      .spyOn(mongoose, "startSession")
      .mockResolvedValue(fakeSession as never);

    jest.spyOn(User, "findById").mockReturnValue({
      select: jest.fn().mockReturnValue({
        session: jest.fn().mockRejectedValue(originalError),
      }),
    } as never);

    const req = {
      userId: "test-user-id",
      body: { password: "deletetest123" },
    } as Request;

    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    await deleteMyAccount(req, res, next);

    expect(fakeSession.abortTransaction).toHaveBeenCalled();
    expect(fakeSession.endSession).toHaveBeenCalled();

    expect(next).toHaveBeenCalledWith(originalError);
  });
  it("should handle endSession failure", async () => {
    const fakeSession = {
      startTransaction: jest.fn(),
      inTransaction: jest.fn().mockReturnValue(false),
      abortTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      endSession: jest
        .fn()
        .mockRejectedValue(new Error("Session cleanup failed")),
    };

    jest
      .spyOn(mongoose, "startSession")
      .mockResolvedValue(fakeSession as never);

    jest.spyOn(User, "findById").mockReturnValue({
      select: jest.fn().mockReturnValue({
        session: jest.fn().mockResolvedValue(null),
      }),
    } as never);

    const req = {
      userId: "test-user-id",
      body: { password: "deletetest123" },
    } as Request;

    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    await deleteMyAccount(req, res, next);

    expect(fakeSession.endSession).toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "User not found",
        statusCode: 404,
      }),
    );
  });
  it("should handle session creation failure", async () => {
    const error = new Error("Session creation failed");

    jest.spyOn(mongoose, "startSession").mockRejectedValue(error);

    const req = {
      userId: "test-user-id",
      body: { password: "deletetest123" },
    } as Request;

    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    await deleteMyAccount(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
  });
  afterEach(async () => {
    jest.restoreAllMocks();
  });
});

describe("requestEmailUpdate Controller", () => {
  it("should return 404 when user not found", async () => {
    const selectMock = jest.fn().mockResolvedValue(null);
    jest
      .spyOn(User, "findById")
      .mockReturnValue({ select: selectMock } as never);
    const req = {
      userId: "test-user-id",
      body: { email: "updatetest@example.com" },
    } as Request;
    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    await requestEmailUpdate(req, res, next);
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "User not found",
        statusCode: 404,
      }),
    );
  });
  it("should return 404 when user is not found during email update", async () => {
    const user = {
      email: "oldemail@example.com",
    };

    const selectMock = jest.fn().mockResolvedValue(user);

    jest
      .spyOn(User, "findById")
      .mockReturnValue({ select: selectMock } as never);

    jest.spyOn(User, "findOne").mockResolvedValue(null as never);

    jest.spyOn(User, "findOneAndUpdate").mockResolvedValue(null as never);

    jest.spyOn(User, "updateOne").mockResolvedValue({} as never);

    const req = {
      userId: "test-user-id",
      body: { email: "newemail@example.com" },
    } as Request;

    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    await requestEmailUpdate(req, res, next);

    expect(User.findOneAndUpdate).toHaveBeenCalled();
    expect(User.updateOne).toHaveBeenCalled();

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "User not found",
        statusCode: 404,
      }),
    );
  });
  afterEach(async () => {
    jest.restoreAllMocks();
  });
});

describe("deleteUsers Controller", () => {
  it("should not abort transaction when session is not in transaction", async () => {
    const fakeSession = {
      startTransaction: jest.fn(),
      inTransaction: jest.fn().mockReturnValue(false),
      abortTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      endSession: jest.fn(),
    };

    jest
      .spyOn(mongoose, "startSession")
      .mockResolvedValue(fakeSession as never);

    jest.spyOn(User, "exists").mockReturnValue({
      session: jest.fn().mockResolvedValue(null),
    } as never);

    const req = {
      params: { id: new mongoose.Types.ObjectId().toString() },
    } as unknown as Request;

    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    await deleteUsers(req, res, next);
    expect(fakeSession.inTransaction).toHaveBeenCalled();
    expect(fakeSession.abortTransaction).not.toHaveBeenCalled();

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "User not found",
        statusCode: 404,
      }),
    );
    expect(fakeSession.endSession).toHaveBeenCalled();
  });
  it("should handle session creation failure", async () => {
    const error = new Error("Session creation failed");

    jest.spyOn(mongoose, "startSession").mockRejectedValue(error);

    const req = {
      params: { id: new mongoose.Types.ObjectId().toString() },
    } as unknown as Request;

    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    await deleteUsers(req, res, next);

    expect(next).toHaveBeenCalledWith(error);
  });
  it("should handle transaction abort failure", async () => {
    const error = new Error("Transaction abort failed");

    const fakeSession = {
      startTransaction: jest.fn(),
      inTransaction: jest.fn().mockReturnValue(true),
      abortTransaction: jest.fn().mockRejectedValue(error),
      commitTransaction: jest.fn(),
      endSession: jest.fn(),
    };

    jest
      .spyOn(mongoose, "startSession")
      .mockResolvedValue(fakeSession as never);

    jest.spyOn(User, "exists").mockReturnValue({
      session: jest.fn().mockResolvedValue(null),
    } as never);

    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const req = {
      params: { id: new mongoose.Types.ObjectId().toString() },
    } as unknown as Request;

    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    await deleteUsers(req, res, next);

    expect(fakeSession.abortTransaction).toHaveBeenCalled();
    expect(consoleSpy).toHaveBeenCalledWith("Transaction abort failed:", error);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "User not found",
        statusCode: 404,
      }),
    );

    expect(fakeSession.endSession).toHaveBeenCalled();
  });
  it("should handle session cleanup failure", async () => {
    const error = new Error("Session cleanup failed");

    const fakeSession = {
      startTransaction: jest.fn(),
      inTransaction: jest.fn().mockReturnValue(false),
      abortTransaction: jest.fn(),
      commitTransaction: jest.fn(),
      endSession: jest.fn().mockRejectedValue(error),
    };

    jest
      .spyOn(mongoose, "startSession")
      .mockResolvedValue(fakeSession as never);

    jest.spyOn(User, "exists").mockReturnValue({
      session: jest.fn().mockResolvedValue(null),
    } as never);

    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const req = {
      params: { id: new mongoose.Types.ObjectId().toString() },
    } as unknown as Request;

    const res = {} as Response;
    const next = jest.fn() as NextFunction;

    await deleteUsers(req, res, next);

    expect(fakeSession.endSession).toHaveBeenCalled();

    expect(consoleSpy).toHaveBeenCalledWith("Session cleanup failed:", error);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "User not found",
        statusCode: 404,
      }),
    );
  });
  afterEach(async () => {
    jest.restoreAllMocks();
  });
});
