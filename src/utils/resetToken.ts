import crypto from "crypto";

export const hashResetToken = (token: string) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};
