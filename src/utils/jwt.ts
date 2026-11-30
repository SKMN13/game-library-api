import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { REFRESH_TOKEN_EXPIRES_IN } from "../config/auth";

export interface AuthPayload {
  userId: string;
  role: "user" | "admin";
  tokenVersion: number;
}

export const generateToken = (
  userId: string,
  role: "user" | "admin",
  tokenVersion: number,
) => {
  const payload: AuthPayload = { userId, role, tokenVersion };
  const token = jwt.sign(payload, process.env.JWT_SECRET as string, {
    expiresIn: "1h",
    algorithm: "HS256",
  });

  return token;
};

export const generateRefreshToken = (
  userId: string,
  role: "user" | "admin",
  tokenVersion: number,
) => {
  const payload: AuthPayload = { userId, role, tokenVersion };
  const refreshToken = jwt.sign(
    payload,
    process.env.JWT_REFRESH_SECRET as string,
    {
      expiresIn: REFRESH_TOKEN_EXPIRES_IN,
      jwtid: randomUUID(),
      algorithm: "HS256",
    },
  );
  return refreshToken;
};

export const verifyRefreshToken = (refreshToken: string) => {
  const verifyToken = jwt.verify(
    refreshToken,
    process.env.JWT_REFRESH_SECRET as string,
    { algorithms: ["HS256"] },
  );

  return verifyToken;
};
