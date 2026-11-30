import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError";

export const originValidation = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const allowedOrigin = process.env.CLIENT_URL || "http://localhost:5173";

  const origin = req.headers.origin;

  if (!origin || origin !== allowedOrigin) {
    return next(new AppError("Invalid request origin", 403));
  }
  next();
};
