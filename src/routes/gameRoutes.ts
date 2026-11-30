import express from "express";
import {
  getGames,
  postGames,
  findGame,
  updateGames,
  deleteGames,
} from "../controllers/gameController";
import { authMiddleware } from "../middlewares/auth";

const router = express.Router();

/**
 * @swagger
 * /games:
 *   get:
 *     summary: Get games
 *     tags: [Games]
 *     description: Retrieves games with pagination, search, genre filtering, sorting, field selection, and date filtering. Normal users can only retrieve their own games. Admins can retrieve all games.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number.
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *         description: Number of games per page. Maximum 100.
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search games by title or genre (case-insensitive).
 *       - in: query
 *         name: genre
 *         schema:
 *           type: string
 *         description: Filter games by genre (case-insensitive).
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [title, -title, genre, -genre]
 *         description: Sort games by title or genre. Prefix with - for descending order. Default is createdAt ascending.
 *       - in: query
 *         name: fields
 *         schema:
 *           type: string
 *         description: Comma-separated fields to return. Allowed values are title and genre.
 *         example: title,genre
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter games by creation date from this date.
 *         example: "2026-01-01"
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter games by creation date up to this date.
 *         example: "2026-12-31"
 *     responses:
 *       '200':
 *         description: Games retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     games:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                           title:
 *                             type: string
 *                             example: Elden Ring
 *                           genre:
 *                             type: string
 *                             example: RPG
 *                           userId:
 *                             type: string
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                           example: 1
 *                         limit:
 *                           type: integer
 *                           example: 10
 *                         total:
 *                           type: integer
 *                           example: 25
 *                         totalPages:
 *                           type: integer
 *                           example: 3
 *       '400':
 *         description: Invalid query parameters, page, limit, date, sort, or fields.
 *       '401':
 *         description: Unauthorized - Access token missing or invalid.
 *       '500':
 *         description: Internal server error.
 */
router.get("/", authMiddleware, getGames);

/**
 * @swagger
 * /games:
 *   post:
 *     summary: Create a new game
 *     tags: [Games]
 *     description: Creates a new game for the authenticated user. The userId is automatically assigned from the access token.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - genre
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 1
 *                 example: Elden Ring
 *               genre:
 *                 type: string
 *                 minLength: 2
 *                 example: RPG
 *     responses:
 *       '201':
 *         description: Game created successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: New game Added successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                     title:
 *                       type: string
 *                       example: Elden Ring
 *                     genre:
 *                       type: string
 *                       example: RPG
 *                     userId:
 *                       type: string
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *       '400':
 *         description: Invalid game data.
 *       '401':
 *         description: Unauthorized - Access token missing or invalid.
 *       '500':
 *         description: Internal server error.
 */
router.post("/", authMiddleware, postGames);

/**
 * @swagger
 * /games/{id}:
 *   get:
 *     summary: Get a game by ID
 *     tags: [Games]
 *     description: Retrieves a game by its MongoDB ObjectId. Normal users can only access their own games, while admins can access any game.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: MongoDB ObjectId of the game.
 *         schema:
 *           type: string
 *           example: 65f123456789abcdef123456
 *     responses:
 *       '200':
 *         description: Game retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                     title:
 *                       type: string
 *                       example: Elden Ring
 *                     genre:
 *                       type: string
 *                       example: RPG
 *                     userId:
 *                       type: string
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *       '400':
 *         description: Invalid game ID.
 *       '401':
 *         description: Unauthorized - Access token missing or invalid.
 *       '404':
 *         description: Game not found or user does not have access to this game.
 *       '500':
 *         description: Internal server error.
 */
router.get("/:id", authMiddleware, findGame);

/**
 * @swagger
 * /games/{id}:
 *   put:
 *     summary: Update a game by ID
 *     tags: [Games]
 *     description: Updates a game's title and genre. Normal users can update only their own games, while admins can update any game.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: MongoDB ObjectId of the game.
 *         schema:
 *           type: string
 *           example: 65f123456789abcdef123456
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - genre
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 1
 *                 example: Elden Ring
 *               genre:
 *                 type: string
 *                 minLength: 2
 *                 example: RPG
 *     responses:
 *       '200':
 *         description: Game updated successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Game update successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                     title:
 *                       type: string
 *                     genre:
 *                       type: string
 *                     userId:
 *                       type: string
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *       '400':
 *         description: Invalid game ID or invalid game data.
 *       '401':
 *         description: Unauthorized - Access token missing or invalid.
 *       '404':
 *         description: Game not found or user does not have access to this game.
 *       '500':
 *         description: Internal server error.
 */
router.put("/:id", authMiddleware, updateGames);

/**
 * @swagger
 * /games/{id}:
 *   delete:
 *     summary: Delete a game by ID
 *     tags: [Games]
 *     description: Deletes a game by its MongoDB ObjectId. Normal users can delete only their own games, while admins can delete any game.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: MongoDB ObjectId of the game.
 *         schema:
 *           type: string
 *           example: 65f123456789abcdef123456
 *     responses:
 *       '200':
 *         description: Game deleted successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: game deleted successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                     title:
 *                       type: string
 *                     genre:
 *                       type: string
 *                     userId:
 *                       type: string
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *       '400':
 *         description: Invalid game ID.
 *       '401':
 *         description: Unauthorized - Access token missing or invalid.
 *       '404':
 *         description: Game not found or user does not have access to this game.
 *       '500':
 *         description: Internal server error.
 */
router.delete("/:id", authMiddleware, deleteGames);

export default router;
