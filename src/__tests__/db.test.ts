import mongoose from "mongoose";
import { connectDB } from "../config/db";
describe("MongoDB test", () => {
  it("should throw error when MongoDB URI is missing", async () => {
    await expect(connectDB("")).rejects.toThrow("MongoDB URI is missing");
  });
  it("should success when MongoDB connect successfully", async () => {
    const spy = jest.spyOn(mongoose, "connect").mockResolvedValueOnce(mongoose);

    await connectDB();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(process.env.MONGO_URI);
  });
  it("should throw error when MongoDB connection fails", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});

    const spy = jest
      .spyOn(mongoose, "connect")
      .mockRejectedValueOnce(new Error("MongoDB connection failed!"));

    await expect(connectDB()).rejects.toThrow("MongoDB connection failed!");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(process.env.MONGO_URI);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
});
