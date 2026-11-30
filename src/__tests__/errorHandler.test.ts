import { errorHandler } from "../middlewares/errorHandler";
import mongoose from "mongoose";
import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError";
import jwt from "jsonwebtoken";

describe("Error Handler", () => {
  it("should return 400 for mongoose validation error", () => {
    const error = new mongoose.Error.ValidationError();

    const req = {} as Request;

    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    } as unknown as Response;

    const next = jest.fn() as NextFunction;

    errorHandler(error, req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      status: "fail",
      message: error.message,
    });
  });
  it("should return custom status code for AppError", () => {
    const error = new AppError("Game not found", 404, {
      field: "gameId",
    });

    const req = {} as Request;

    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    } as unknown as Response;

    const next = jest.fn() as NextFunction;

    errorHandler(error, req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      status: "fail",
      message: "Game not found",
      errors: { field: "gameId" },
    });
  });
  it("should return 401 for JWT error", () => {
    const error = new jwt.JsonWebTokenError("Invalid token");

    const req = {} as Request;

    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    } as unknown as Response;

    const next = jest.fn() as NextFunction;

    errorHandler(error, req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      status: "fail",
      message: "UnAuthorized token",
    });
  });
  it("should return 409 for duplicate key error", () => {
    const error = { code: 11000 };

    const req = {} as Request;

    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    } as unknown as Response;

    const next = jest.fn() as NextFunction;

    errorHandler(error, req, res, next);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      status: "fail",
      message: "email already exist",
    });
  });
  it("should return 500 for unknown error", () => {
    const error = new Error("Database connection failed");

    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const req = {} as Request;

    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    } as unknown as Response;

    const next = jest.fn() as NextFunction;

    errorHandler(error, req, res, next);

    expect(consoleSpy).toHaveBeenCalledWith("SERVER ERROR:", error);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      status: "fail",
      message: "something went wrong",
      errors:undefined
    });

    consoleSpy.mockRestore();
  });
});
