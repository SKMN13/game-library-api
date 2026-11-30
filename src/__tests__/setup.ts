import mongoose from "mongoose";
import { connectDB } from "../config/db";

import dotenv from "dotenv";

dotenv.config();
jest.setTimeout(30000);
beforeAll(async () => {
  await connectDB(process.env.MONGO_TEST_URI);
});


afterAll(async () => {
  await mongoose.connection.close();
});
