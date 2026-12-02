const requiredEnvVariables = [
  "JWT_SECRET",
  "JWT_REFRESH_SECRET",
  "MONGO_URI",
  "CLIENT_URL",
];

export const validateEnv = () => {
  for (const variable of requiredEnvVariables) {
    if (!process.env[variable]?.trim()) {
      throw new Error(`${variable} is missing in environmental variables`);
    }
  }

  const jwtSecrets = ["JWT_SECRET", "JWT_REFRESH_SECRET"];
  if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) {
    throw new Error("JWT secrets must be different");
  }
  for (const secret of jwtSecrets) {
    if (process.env[secret]!.trim().length < 64) {
      throw new Error(`${secret} must be at least 64 characters long`);
    }
  }
};
