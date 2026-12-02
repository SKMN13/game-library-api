import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AppError } from "../utils/AppError";
import { User } from "../models/userModels";

export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      throw new AppError("Invalid token", 401);
    }
    const match = /^Bearer\s+(\S+)$/i.exec(authHeader);

    if (!match) {
      throw new AppError("Invalid token", 401);
    }

    const token = match[1]!;

    const decoded = jwt.verify(token, process.env.JWT_SECRET as string, {
      algorithms: ["HS256"],
    });

    if (
      typeof decoded === "string" ||
      !("userId" in decoded) ||
      !("role" in decoded) ||
      typeof decoded.userId !== "string" ||
      typeof decoded.tokenVersion !== "number" ||
      (decoded.role !== "admin" && decoded.role !== "user")
    ) {
      throw new AppError("Invalid token", 401);
    }

    const user = await User.findById(decoded.userId).select("+tokenVersion");
    console.log({
      decodedUserId: decoded.userId,
      userFound: !!user,
      decodedTokenVersion: decoded.tokenVersion,
      dbTokenVersion: user?.tokenVersion,
    });
    if (!user) {
      throw new AppError("Invalid token", 401);
    }
    if (decoded.tokenVersion !== user.tokenVersion) {
      throw new AppError("token has been revoked", 401);
    }

    req.userId = decoded.userId;
    req.role = user.role;
    req.tokenVersion = decoded.tokenVersion;
    next();
  } catch (error: unknown) {
    next(error);
  }
};

export const adminMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (req.role !== "admin") {
    return next(new AppError("Invalid Admin", 403));
  }
  return next();
};
