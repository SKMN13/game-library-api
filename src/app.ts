import express = require("express");
import gameRoutes from "./routes/gameRoutes";
import { errorHandler } from "./middlewares/errorHandler";
import { logger } from "./middlewares/logger";
import userRoutes from "./routes/userRoutes";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger";

dotenv.config();

const app = express();


const globalLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: "fail",
    message: "Too many requests,Please try again later",
  },
});

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
  }),
);

app.use(globalLimit);
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());
app.use(logger);

app.get("/", (req, res) => {
  res.send("Gaming Library api is running!");
});

app.use("/games", gameRoutes);
app.use("/users", userRoutes);
app.use(errorHandler);

export default app;
