import { z } from "zod";

export const gameSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required"),
    genre: z.string().trim().min(2, "Genre is required"),
  })
  .strict();
