import mongoose from "mongoose";
import app from "./app";
import { connectDB } from "./config/db";
import { validateEnv } from "./config/env";
console.log("Node.js version:", process.version);
const PORT = Number(process.env.PORT) || 5000;

let server: ReturnType<typeof app.listen> | undefined;

const serverStart = async () => {
  try {
    validateEnv();
    await connectDB();

    server = app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error: unknown) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

let isShuttingDown = false;

const gracefulShutdown = () => {
  if (isShuttingDown) return;

  isShuttingDown = true;

  console.log("Shutting down server...");

  if (!server) {
    mongoose
      .disconnect()
      .then(() => {
        process.exitCode = 0;
      })
      .catch((error) => {
        console.error("MongoDB disconnect failed:", error);
        process.exitCode = 1;
      });
    return;
  }

  server.close(async (error) => {
    if (error) {
      console.error("Server shutdown failed:", error);
      process.exitCode = 1;
    }

    try {
      await mongoose.disconnect();
      console.log("MongoDB disconnected successfully!");
    } catch (error) {
      console.error("MongoDB disconnect failed:", error);
      process.exitCode = 1;
    }
  });
};

process.on("SIGTERM", gracefulShutdown);
process.on("SIGINT", gracefulShutdown);

serverStart();
