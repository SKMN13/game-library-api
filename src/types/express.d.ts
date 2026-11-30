declare global {
  namespace Express {
    interface Request {
      userId: string;
      role: "user" | "admin";
      tokenVersion: number;
    }
  }
}

export {};
