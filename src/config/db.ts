import mongoose from "mongoose";

export const connectDB = async (
  uri: string = process.env.MONGO_URI as string,
) => {
  try {
    if (!uri) {
      throw new Error("MongoDB URI is missing");
    }
    await mongoose.connect(uri);

    console.log("MongoDB connected successfully!");
  } catch (error) {
    console.error("MongoDB connection failed!", error);
    throw error;
  }
};
