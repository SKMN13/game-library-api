import { NextFunction, Request, Response } from "express";
import { Game } from "../models/gameModels";
import { gameSchema } from "../validations/gameValidation";
import mongoose from "mongoose";
import { successResponse } from "../utils/response";
import { AppError } from "../utils/AppError";

export const getGames = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      genre,
      sort,
      fields,
      from,
      to,
    } = req.query;
    const allowedQueryParams = [
      "page",
      "limit",
      "search",
      "genre",
      "sort",
      "fields",
      "from",
      "to",
    ];
    const queryKeys = Object.keys(req.query);
    const invalidParams = queryKeys.filter((key) => {
      return !allowedQueryParams.includes(key);
    });

    if (invalidParams.length > 0) {
      throw new AppError("Invalid query parameters", 400);
    }
    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    if (
      !Number.isInteger(pageNumber) ||
      !Number.isInteger(limitNumber) ||
      pageNumber < 1 ||
      limitNumber < 1 ||
      limitNumber > 100
    ) {
      throw new AppError("Invalid page or limit", 400);
    }
    const skip = (pageNumber - 1) * limitNumber;
    const filter: any = {};

    if (req.role !== "admin") {
      filter.userId = req.userId;
    }

    if (search) {
      filter.$or = [
        {
          title: { $regex: search, $options: "i" },
        },
        { genre: { $regex: search, $options: "i" } },
      ];
    }

    if (genre) {
      filter.genre = { $regex: genre, $options: "i" };
    }

    const dateFilter: any = {};
    if (from) {
      const fromDate = from.toString();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
        throw new AppError("Invalid date format", 400);
      }

      const date = new Date(from.toString());

      if (
        isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== fromDate
      ) {
        throw new AppError("Invalid date", 400);
      }
      date.setHours(23, 59, 59, 999);
      dateFilter.$gte = date;
    }
    if (to) {
      const toDate = to.toString();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
        throw new AppError("Invalid date format", 400);
      }
      const date = new Date(to.toString());
      if (isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== toDate) {
        throw new AppError("Invalid date", 400);
      }
      date.setHours(23, 59, 59, 999);
      dateFilter.$lte = date;
    }
    if (dateFilter.$gte && dateFilter.$lte) {
      if (dateFilter.$gte > dateFilter.$lte) {
        throw new AppError("from date cannot be graterthan to date", 400);
      }
    }
    if (Object.keys(dateFilter).length > 0) {
      filter.createdAt = dateFilter;
    }

    if (
      sort &&
      sort !== "title" &&
      sort !== "-title" &&
      sort !== "genre" &&
      sort !== "-genre"
    ) {
      throw new AppError("Invalid sort", 400);
    }

    let query = Game.find(filter)
      .sort(sort ? (sort as string) : { createdAt: 1 })
      .skip(skip)
      .limit(limitNumber);

    if (fields) {
      const select = fields?.toString().split(",");

      const allowedFields = ["title", "genre"];
      const hasInvalidField = select.some((field) => {
        return !allowedFields.includes(field);
      });
      if (hasInvalidField) {
        throw new AppError("Invalid field", 400);
      }
      query = query.select(select);
    }

    const games = await query;

    const total = await Game.countDocuments(filter);
    const totalPages = Math.ceil(total / limitNumber);

    const pagination = {
      page: pageNumber,
      limit: limitNumber,
      total,
      totalPages,
    };
    successResponse(res, 200, { games, pagination });
  } catch (error: unknown) {
    next(error);
  }
};

export const findGame = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError("Invalid game Id", 400);
    }
    const filter: any = { _id: id };
    if (req.role !== "admin") {
      filter.userId = req.userId;
    }
    const game = await Game.findOne(filter);
    if (!game) {
      throw new AppError("Game not found", 404);
    }
    successResponse(res, 200, game);
  } catch (error: unknown) {
    next(error);
  }
};
export const postGames = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = gameSchema.safeParse(req.body);
    if (!result.success) {
      throw new AppError("Invalid game data", 400, result.error.issues);
    }
    const { title, genre } = result.data;
    const newGame = new Game({ title, genre, userId: req.userId });

    await newGame.save();

    successResponse(res, 201, newGame, "New game Added successfully");
  } catch (error: unknown) {
    next(error);
  }
};

export const updateGames = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError("Invalid game id", 400);
    }
    const result = gameSchema.safeParse(req.body);

    if (!result.success) {
      throw new AppError("Invalid game data", 400, result.error.issues);
    }
    const filter: any = { _id: id };
    if (req.role !== "admin") {
      filter.userId = req.userId;
    }
    const { title, genre } = result.data;
    const updateGame = await Game.findOneAndUpdate(
      filter,
      { title, genre },
      { returnDocument: "after", runValidators: true },
    );
    if (!updateGame) {
      throw new AppError("Game not found", 404);
    }

    successResponse(res, 200, updateGame, "Game update successfully");
  } catch (error: unknown) {
    next(error);
  }
};

export const deleteGames = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError("Invalid game id", 400);
    }
    const filter: any = { _id: id };
    if (req.role !== "admin") {
      filter.userId = req.userId;
    }

    const deleteGame = await Game.findOneAndDelete(filter);
    if (!deleteGame) {
      throw new AppError("Game not found", 404);
    }

    successResponse(res, 200, deleteGame, "game deleted successfully");
  } catch (error: unknown) {
    next(error);
  }
};
