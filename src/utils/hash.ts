import bcrypt from "bcrypt";
import crypto from "crypto";

export const prepareValue = (value: string) => {
  return crypto.createHash("sha256").update(value).digest("hex");
};

export const hashValue = async (value: string) => {
  const preparedValue = prepareValue(value);

  return await bcrypt.hash(preparedValue, 10);
};

export const compareValue = async (value: string, hashValue: string) => {
  const preparedValue = prepareValue(value);
  return await bcrypt.compare(preparedValue, hashValue);
};


