import { Response } from "express";

export const successResponse = (
  res: Response,
  statusCode: number,
  data: unknown,
  message?: string,
) => {
  return res.status(statusCode).json({ status: "success", data, message });
};

export const errorResponse = (
  res: Response,
  statusCode: number,
  message: string,
  errors?: unknown,
) => {
  return res.status(statusCode).json({ status: "fail", message, errors });
};
