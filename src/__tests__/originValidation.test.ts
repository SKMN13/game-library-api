import { Request, Response, NextFunction } from "express";
import { originValidation } from "../middlewares/originValidation";

describe("originValidation middleware", () => {
  it("should allow valid origin", () => {
    const req = {
      headers: {
        origin: "http://localhost:5173",
      },
    } as Request;
    const res = {} as Response;
    const next = jest.fn() as unknown as NextFunction;
    originValidation(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });
  it("should use default origin when CLIENT_URL is undefined", () => {
    const originalClientUrl = process.env.CLIENT_URL;

    delete process.env.CLIENT_URL;

    const req = {
      headers: {
        origin: "http://localhost:5173",
      },
    } as Request;
    const res = {} as Response;

    const next = jest.fn();

    originValidation(req, res, next);

    expect(next).toHaveBeenCalledWith();

    if (originalClientUrl !== undefined) {
      process.env.CLIENT_URL = originalClientUrl;
    }
  });
});
