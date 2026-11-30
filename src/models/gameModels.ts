import { Schema, model } from "mongoose";
interface IGame {
  title: string;
  genre: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}
const gameSchema = new Schema<IGame>(
  {
    title: { type: String, required: [true, "title is required"], trim: true },
    genre: { type: String, required: [true, "genre is required"], trim: true },
    userId: { type: String, required: true },
  },
  { timestamps: true },
);

export const Game = model<IGame>("Game", gameSchema);
