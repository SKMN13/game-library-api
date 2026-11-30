import { Request, Response, NextFunction } from "express";
import { errorResponse } from "../utils/response";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { AppError } from "../utils/AppError";
export const errorHandler = (
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (error instanceof AppError) {
    return errorResponse(res, error.statusCode, error.message, error.errors);
  }
  if (error instanceof jwt.JsonWebTokenError) {
    return errorResponse(res, 401, "UnAuthorized token");
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    return errorResponse(res, 409, "email already exist");
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return errorResponse(res, 400, error.message);
  }
  console.error("SERVER ERROR:", error);
  return errorResponse(res, 500, "something went wrong");
};
