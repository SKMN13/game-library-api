import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { authMiddleware } from "../middlewares/auth";
import { User } from "../models/userModels";
describe("Auth Middleware", () => {
  it("should reject when JWT payload is invalid", async () => {
    const token = jwt.sign(
      {
        userId: "test-user-id",
        tokenVersion: 0,
      },
      process.env.JWT_SECRET as string,
    );

    const req = {
      headers: {
        authorization: `Bearer ${token}`,
      },
    } as Request;

    const next = jest.fn() as NextFunction;

    await authMiddleware(req, {} as Response, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Invalid token",
      }),
    );
  });
  it("should reject when user does not exist", async () => {
    const token = jwt.sign(
      {
        userId: "test-user-id",
        role: "user",
        tokenVersion: 0,
      },
      process.env.JWT_SECRET as string,
    );

    const selectMock = jest.fn().mockResolvedValue(null);

    const userSpy = jest
      .spyOn(User, "findById")
      .mockReturnValue({ select: selectMock } as never);

    const req = {
      headers: {
        authorization: `Bearer ${token}`,
      },
    } as Request;

    const next = jest.fn();

    await authMiddleware(req, {} as Response, next);

    expect(userSpy).toHaveBeenCalledWith("test-user-id");
    expect(selectMock).toHaveBeenCalledWith("+tokenVersion");

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Invalid token",
      }),
    );

    userSpy.mockRestore();
  });
  it.each(["Bearer", "Basic token", "Bearer token extra"])(
    "should reject malformed authorization header: %s",
    async (authorization) => {
      const req = {
        headers: {
          authorization,
        },
      } as Request;

      const res = {} as Response;

      const next = jest.fn();

      await authMiddleware(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          message: "Invalid token",
        }),
      );
    },
  );
});
