import request from "supertest";
import app from "../app";
import { User } from "../models/userModels";
import { Game } from "../models/gameModels";
import { generateToken } from "../utils/jwt";
import mongoose from "mongoose";

describe("GET /games", () => {
  let adminToken: string;
  let token: string;
  let secondToken: string;
  let userId: string;
  let secondUserId: string;
  let firstGameId: string;
  let thirdGameId: string;
  let secondUserGameId: string;

  const testEmails = [
    "testadmin@example.com",
    "testuser@example.com",
    "testuser2@example.com",
  ];

  beforeAll(async () => {
    await Game.deleteMany({});
    await User.deleteMany({});
    const admin = await User.create({
      userName: "Test Admin",
      email: "testadmin@example.com",
      password: "testpassword123",
      role: "admin",
    });
    adminToken = generateToken(admin.id, admin.role, admin.tokenVersion);
    const user = await User.create({
      userName: "Test User",
      email: "testuser@example.com",
      password: "testpassword123",
      role: "user",
    });
    userId = user.id;
    const games = await Game.create([
      {
        title: "Test Game",
        genre: "Action",
        userId,
        createdAt: new Date("2026-01-01"),
      },
      {
        title: "Second Test Game",
        genre: "Adventure",
        userId,
        createdAt: new Date("2026-04-05"),
      },
      {
        title: "Third Test Game",
        genre: "RPG",
        userId,
        createdAt: new Date("2026-10-15"),
      },
    ]);
    const firstGame = games[0];
    const thirdGame = games[2];

    if (!firstGame) {
      throw new Error("Test game creation failed");
    }
    if (!thirdGame) {
      throw new Error("Test game creation failed");
    }

    firstGameId = firstGame.id;
    thirdGameId = thirdGame.id;
    token = generateToken(user.id, user.role, user.tokenVersion);

    const secondUser = await User.create({
      userName: "Second Test User",
      email: "testuser2@example.com",
      password: "testpassword123",
      role: "user",
    });
    secondUserId = secondUser.id;
    const secondUserGame = await Game.create({
      title: "First Test Game",
      genre: "Adventure",
      userId: secondUserId,
    });
    secondUserGameId = secondUserGame.id;
    secondToken = generateToken(
      secondUser.id,
      secondUser.role,
      secondUser.tokenVersion,
    );
  });
  it("should allow admin get user's games", async () => {
    const response = await request(app)
      .get("/games")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(4);
    expect(response.body.data.games).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId }),
        expect.objectContaining({ userId: secondUserId }),
      ]),
    );
  });
  it("should return 200 and games", async () => {
    const response = await request(app)
      .get("/games")
      .set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(3);
    expect(response.body.data.games[0].title).toBe("Test Game");
    expect(response.body.data.games[0].genre).toBe("Action");
  });
  it("should return only games owned by the logged-in user", async () => {
    const response = await request(app)
      .get("/games")
      .set("Authorization", `Bearer ${secondToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(1);
    expect(response.body.data.games[0].title).toBe("First Test Game");
    expect(response.body.data.games[0].genre).toBe("Adventure");
  });
  it("should return 200 with valid user", async () => {
    const response = await request(app)
      .get(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
  });
  it("should admin allow to find the other users's games", async () => {
    const response = await request(app)
      .get(`/games/${thirdGameId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(200);

    expect(response.body.data.title).toBe("Third Test Game");
    expect(response.body.data.genre).toBe("RPG");
  });
  it("should return 401 without token", async () => {
    const response = await request(app).get("/games");
    expect(response.status).toBe(401);
  });

  it("should return 401 with invalid token", async () => {
    const response = await request(app)
      .get("/games")
      .set("Authorization", "Bearer Invalid-token");

    expect(response.status).toBe(401);
  });

  it("should not allow users to access other users' games", async () => {
    const response = await request(app)
      .get(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${secondToken}`);

    expect(response.status).toBe(404);
  });

  it("should return 400 with Invalid game Id", async () => {
    const response = await request(app)
      .get("/games/invalid-id")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
  });

  it("should return 404 when game is not found", async () => {
    const response = await request(app)
      .get("/games/507f1f77bcf86cd799439011")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(404);
  });
  it("should return paginated games", async () => {
    const response = await request(app)
      .get("/games?page=1&limit=2")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(2);
    expect(response.body.data.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
  });
  it("should return 400 when invalid page or limit", async () => {
    const response = await request(app)
      .get("/games?page=-1&limit=2")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid page or limit");
  });
  it("should return second page of games", async () => {
    const response = await request(app)
      .get("/games?page=2&limit=2")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(1);
    expect(response.body.data.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
  });

  it("should search games by title or genre", async () => {
    const response = await request(app)
      .get("/games?search=action")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(1);
    expect(response.body.data.games[0].genre).toBe("Action");
  });
  it("should search games by title", async () => {
    const response = await request(app)
      .get("/games?search=second")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(1);
    expect(response.body.data.games[0].title).toBe("Second Test Game");
  });
  it("should search games case-insensitively", async () => {
    const response = await request(app)
      .get("/games?search=ACTION")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(1);
    expect(response.body.data.games[0].genre).toBe("Action");
  });
  it("should return empty array when no games match search", async () => {
    const response = await request(app)
      .get("/games?search=nonexistent")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(0);
  });
  it("should filter games by genre", async () => {
    const response = await request(app)
      .get("/games?genre=RPG")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(1);
    expect(response.body.data.games[0].genre).toBe("RPG");
  });
  it("should return empty array when no genre matches", async () => {
    const response = await request(app)
      .get("/games?genre=Horror")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(0);
  });
  it("should filter games by genre case-insensitively", async () => {
    const response = await request(app)
      .get("/games?genre=ACTION")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(1);
    expect(response.body.data.games[0].genre).toBe("Action");
  });
  it("should return 400 when invalid query parameters", async () => {
    const response = await request(app)
      .get("/games?path")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid query parameters");
  });
  it("should return 400 when invalid sort", async () => {
    const response = await request(app)
      .get("/games?sort=1")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid sort");
  });
  it("should sort games by title in ascending order", async () => {
    const response = await request(app)
      .get("/games?sort=title")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games.map((game: any) => game.title)).toEqual([
      "Second Test Game",
      "Test Game",
      "Third Test Game",
    ]);
  });
  it("should sort games by title in descending order", async () => {
    const response = await request(app)
      .get("/games?sort=-title")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    const titles = response.body.data.games.map((game: any) => game.title);
    const sortTitles = [...titles].sort((a, b) => b.localeCompare(a));
    expect(titles).toEqual(sortTitles);
  });
  it("should sort games by genre in ascending order", async () => {
    const response = await request(app)
      .get("/games?sort=genre")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    const genres = response.body.data.games.map((game: any) => game.genre);
    const sortGenres = [...genres].sort((a, b) => a.localeCompare(b));
    expect(genres).toEqual(sortGenres);
  });
  it("should sort games by genre in descending order", async () => {
    const response = await request(app)
      .get("/games?sort=-genre")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games.map((game: any) => game.genre)).toEqual([
      "RPG",
      "Adventure",
      "Action",
    ]);
  });

  it("should return only title field", async () => {
    const response = await request(app)
      .get("/games?fields=title")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games[0].title).toBeDefined();
    expect(response.body.data.games[0].genre).toBeUndefined();
  });
  it("shound return ony genre field", async () => {
    const response = await request(app)
      .get("/games?fields=genre")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games[0].genre).toBeDefined();
    expect(response.body.data.games[0].title).toBeUndefined();
  });
  it("shound return title & genre field", async () => {
    const response = await request(app)
      .get("/games?fields=title,genre")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games[0].title).toBeDefined();
    expect(response.body.data.games[0].genre).toBeDefined();
  });
  it("should reject invalid fields", async () => {
    const response = await request(app)
      .get("/games?fields=genre,horror")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
  });
  it("should filter games by from date", async () => {
    const response = await request(app)
      .get("/games?from=2026-04-01")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(2);
  });
  it("should filter games by to date", async () => {
    const response = await request(app)
      .get("/games?to=2026-05-01")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(2);
  });

  it("should filter games within a date range", async () => {
    const response = await request(app)
      .get("/games?from=2025-01-01&to=2026-10-01")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(2);
  });
  it("should return 400 for invalid from date", async () => {
    const response = await request(app)
      .get("/games?from=Invalid-Date")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
  });
  it("should return 400 for invalid to date", async () => {
    const response = await request(app)
      .get("/games?to=Invalid-Date")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
  });
  it("should return 400 from when from date is greater than to date", async () => {
    const response = await request(app)
      .get("/games?from=2026-12-12&to=2026-11-01")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
  });
  it("should return empty games for a future from date", async () => {
    const response = await request(app)
      .get("/games?from=2026-12-12")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(0);
  });
  it("should return empty games when no games match the date range", async () => {
    const response = await request(app)
      .get("/games?from=2026-12-12&to=2027-01-01")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.games).toHaveLength(0);
  });
  it("should return 400 when from date is only year", async () => {
    const response = await request(app)
      .get("/games?from=2026")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
  });

  it("should return 400 for an invalid calendar date in from", async () => {
    const response = await request(app)
      .get("/games?from=2026-02-30")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
  });

  it("should return 400 for an invalid calendar date in to", async () => {
    const response = await request(app)
      .get("/games?to=2026-02-30")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
  });

  afterAll(async () => {
    await Game.deleteMany({});
    await User.deleteMany({});
  });
});

describe("PUT /games/:id", () => {
  let token: string;
  let secondToken: string;
  let updateAdminToken: string;
  let userId: string;
  let secondUserId: string;
  let firstGameId: string;
  let secondGameId: string;

  beforeAll(async () => {
    await Game.deleteMany({
      email: {
        $in: [
          "updatetestadmin@example.com",
          "updateuser@example.com",
          "updateuser2@example.com",
        ],
      },
    });
    await User.deleteMany({
      email: {
        $in: [
          "updatetestadmin@example.com",
          "updateuser@example.com",
          "updateuser2@example.com",
        ],
      },
    });
    const admin = await User.create({
      userName: "Update Admin Test",
      email: "updatetestadmin@example.com",
      password: "testpassword123",
      role: "admin",
    });
    updateAdminToken = generateToken(admin.id, admin.role, admin.tokenVersion);
    const user = await User.create({
      userName: "Update Test User",
      email: "updateuser@example.com",
      password: "testpassword123",
      role: "user",
    });
    userId = user.id;
    token = generateToken(user.id, user.role, user.tokenVersion);
    const firstGame = await Game.create({
      title: "Original Game",
      genre: "Action",
      userId,
    });
    firstGameId = firstGame.id;
    const secondUser = await User.create({
      userName: "Second Update User",
      email: "updateuser2@example.com",
      password: "testpassword123",
      role: "user",
    });
    secondUserId = secondUser.id;
    secondToken = generateToken(
      secondUser.id,
      secondUser.role,
      secondUser.tokenVersion,
    );
    const secondGame = await Game.create({
      title: "Original Second Game",
      genre: "Adventure",
      userId: secondUserId,
    });
    secondGameId = secondGame.id;
  });
  it("should not allow another user to update the game", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${secondToken}`)
      .send({ title: "UnAuthorized Update", genre: "Adventure" });

    const game = await Game.findById(firstGameId);

    expect(response.status).toBe(404);
    expect(game?.title).toBe("Original Game");
    expect(game?.genre).toBe("Action");
  });
  it("should allow user to update the game", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Update Game", genre: "Action" });

    expect(response.status).toBe(200);
    expect(response.body.data.title).toBe("Update Game");
    expect(response.body.data.genre).toBe("Action");
  });
  it("should allow admin to update the user's game", async () => {
    const response = await request(app)
      .put(`/games/${secondGameId}`)
      .set("Authorization", `Bearer ${updateAdminToken}`)
      .send({ title: "New Game", genre: "RPG" });

    expect(response.status).toBe(200);
    expect(response.body.data.title).toBe("New Game");
    expect(response.body.data.genre).toBe("RPG");
  });
  it("should return 401 when token is missing", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .send({ title: "Missing Token", genre: "Action" });

    expect(response.status).toBe(401);
  });
  it("should return 401 when token is Invalid", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", "Invalid-Token")
      .send({ title: "Invalid Token", genre: "Action" });

    expect(response.status).toBe(401);
  });
  it("should return 400 when gameId is invalid ObjectId", async () => {
    const response = await request(app)
      .put("/games/54gy68i8")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Invalid ObjectId", genre: "Action" });

    expect(response.status).toBe(400);
  });
  it("should return 404 when game is  not found", async () => {
    const nonExistingGameId = new mongoose.Types.ObjectId().toString();
    const response = await request(app)
      .put(`/games/${nonExistingGameId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Update Game", genre: "Adventure" });

    expect(response.status).toBe(404);
  });
  it("should return 400 when title is  missing", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ genre: "Adventure" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid game data");
  });
  it("should return 400 when title is  empty", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: " ", genre: "Adventure" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid game data");
  });
  it("should return 400 when genre is  missing", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Update game" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid game data");
  });
  it("should return 400 when genre is  empty", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Update Game", genre: " " });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid game data");
  });
  it("should return 400 when genre is  one character", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Update game", genre: "a" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid game data");
  });
  it("should return 400 when title is  number", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: 5, genre: "Action" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid game data");
  });
  it("should return 400 when genre is  number", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Update Game", genre: 3 });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid game data");
  });

  it("should return 400 when request body contains extra fields", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Update Game", genre: "Action", role: "user" });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid game data");
  });
  it("should return 400 when request body is empty", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({});
    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Invalid game data");
  });
  it("should not update game in database when request is invalid ", async () => {
    const response = await request(app)
      .put(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "", genre: "Puzzle" });
    const game = await Game.findById(firstGameId);
    expect(response.status).toBe(400);
    expect(game?.title).toBe("Update Game");
    expect(game?.genre).toBe("Action");
  });

  afterAll(async () => {
    await Game.deleteMany({
      email: {
        $in: [
          "updatetestadmin@example.com",
          "updateuser@example.com",
          "updateuser2@example.com",
        ],
      },
    });
    await User.deleteMany({
      email: {
        $in: [
          "updatetestadmin@example.com",
          "updateuser@example.com",
          "updateuser2@example.com",
        ],
      },
    });
  });
});

describe("DELETE /games/:id", () => {
  let token: string;
  let secondToken: string;
  let thirdToken: string;
  let adminToken: string;
  let userId: string;
  let secondUserId: string;
  let thirdUserId: string;
  let adminId: string;
  let firstGameId: string;
  let secondGameId: string;
  let thirdGameId: string;
  beforeAll(async () => {
    await User.deleteMany({
      email: {
        $in: [
          "deleteuser@example.com",
          "deleteuser2@example.com",
          "deleteuser3@example.com",
          "deleteadmin@example.com",
        ],
      },
    });

    const user = await User.create({
      userName: "Delete User",
      email: "deleteuser@example.com",
      password: "testpassword123",
      role: "user",
    });

    userId = user.id;

    token = generateToken(user.id, user.role, user.tokenVersion);
    const firstGame = await Game.create({
      title: "Delete Test Game",
      genre: "Action",
      userId,
    });
    firstGameId = firstGame.id;

    const secondUser = await User.create({
      userName: "Delete Second User",
      email: "deleteuser2@example.com",
      password: "testpassword123",
      role: "user",
    });
    secondUserId = secondUser.id;
    secondToken = generateToken(
      secondUser.id,
      secondUser.role,
      secondUser.tokenVersion,
    );

    const secondGame = await Game.create({
      title: "Delete Second Game",
      genre: "Adventure",
      userId: secondUserId,
    });
    secondGameId = secondGame.id;

    const thirdUser = await User.create({
      userName: "Delete Third User",
      email: "deleteuser3@example.com",
      password: "testpassword123",
      role: "user",
    });
    thirdUserId = thirdUser.id;
    thirdToken = generateToken(
      thirdUser.id,
      thirdUser.role,
      thirdUser.tokenVersion,
    );

    const thirdGame = await Game.create({
      title: "Delete Third Game",
      genre: "Puzzle",
      userId: thirdUserId,
    });
    thirdGameId = thirdGame.id;

    const admin = await User.create({
      userName: "Delete Admin",
      email: "deleteadmin@example.com",
      password: "testpassword123",
      role: "admin",
    });
    adminId = admin.id;
    adminToken = generateToken(admin.id, admin.role, admin.tokenVersion);
  });

  it("should not allow second user to delete first user's game", async () => {
    const response = await request(app)
      .delete(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${secondToken}`);

    const game = await Game.findById(firstGameId);

    expect(response.status).toBe(404);
    expect(game?.title).toBe("Delete Test Game");
    expect(game?.genre).toBe("Action");
  });
  it("should not allow first user to delete second user's game", async () => {
    const response = await request(app)
      .delete(`/games/${secondGameId}`)
      .set("Authorization", `Bearer ${token}`);

    const game = await Game.findById(secondGameId);

    expect(response.status).toBe(404);
    expect(game?.title).toBe("Delete Second Game");
    expect(game?.genre).toBe("Adventure");
  });

  it("should allow first user to delete their own game", async () => {
    const response = await request(app)
      .delete(`/games/${firstGameId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.title).toBe("Delete Test Game");
    expect(response.body.data.genre).toBe("Action");

    const game = await Game.findById(firstGameId);
    expect(game).toBeNull();
  });
  it("should allow second user to delete their own game", async () => {
    const response = await request(app)
      .delete(`/games/${secondGameId}`)
      .set("Authorization", `Bearer ${secondToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.title).toBe("Delete Second Game");
    expect(response.body.data.genre).toBe("Adventure");

    const game = await Game.findById(secondGameId);
    expect(game).toBeNull();
  });

  it("should return 401 with invalid token", async () => {
    const response = await request(app)
      .delete(`/games/${firstGameId}`)
      .set("Authorization", "Bearer Invalid-token");

    expect(response.status).toBe(401);
  });
  it("should return 401 when token is missing", async () => {
    const response = await request(app).delete(`/games/${firstGameId}`);

    expect(response.status).toBe(401);
  });
  it("should return 400 when gameId is invalid ObjectId", async () => {
    const response = await request(app)
      .delete("/games/53uu76y8t7")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
  });

  it("should return 404 when game is  not found", async () => {
    const nonExistingGameId = new mongoose.Types.ObjectId().toString();

    const response = await request(app)
      .delete(`/games/${nonExistingGameId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(404);
  });

  it("should allow admin to delete any user's game", async () => {
    const response = await request(app)
      .delete(`/games/${thirdGameId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    const game = await Game.findById(thirdGameId);
    expect(response.status).toBe(200);
    expect(response.body.data.title).toBe("Delete Third Game");
    expect(response.body.data.genre).toBe("Puzzle");
    expect(game).toBeNull();
  });

  afterAll(async () => {
    await Game.deleteMany({
      userId: { $in: [userId, secondUserId, thirdUserId, adminId] },
    });
    await User.deleteMany({
      _id: { $in: [userId, secondUserId, thirdUserId, adminId] },
    });
  });
});

describe("POST /games", () => {
  let token: string;
  let userId: string;
  beforeAll(async () => {
    await User.deleteMany({ email: "postuser@example.com" });

    const user = await User.create({
      userName: "Post Test User",
      email: "postuser@example.com",
      password: "testpassword123",
      role: "user",
    });
    userId = user.id;
    token = generateToken(user.id, user.role, user.tokenVersion);
  });
  it("should allow to create a new game", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Post New Game",
        genre: "Action",
      });

    expect(response.status).toBe(201);
    expect(response.body.data.title).toBe("Post New Game");
    expect(response.body.data.genre).toBe("Action");
    expect(response.body.data.userId).toBe(userId);

    const game = await Game.findById(response.body.data._id);
    expect(game).not.toBeNull();
    expect(game?.title).toBe("Post New Game");
  });
  it("should return 401 with invalid token", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", "Bearer Invalid-token")
      .send({ title: "Invalid Token Game", genre: "Action" });

    expect(response.status).toBe(401);
  });
  it("should return 401 when token is missing", async () => {
    const response = await request(app).post("/games").send({
      title: "No Token Game",
      genre: "Action",
    });

    expect(response.status).toBe(401);
  });
  it("should return 400 with invalid game data", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "", genre: "Action" });

    expect(response.status).toBe(400);
  });
  it("should return 400 when genre is missing", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Missing Genre Game",
      });

    expect(response.status).toBe(400);
  });
  it("should return 400 with empty request body", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({});

    expect(response.status).toBe(400);
  });
  it("should reject extra fields", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Test Game",
        genre: "Action",
        role: "admin",
      });

    expect(response.status).toBe(400);
  });
  it("should reject userId from request body", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Original Game test",
        genre: "Action",
        userId: "547645ft",
      });

    expect(response.status).toBe(400);
  });

  it("should return 400 when title is missing", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({
        genre: "Action",
      });

    expect(response.status).toBe(400);
  });
  it("should return 400 when title is empty", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: " ",
        genre: "Action",
      });

    expect(response.status).toBe(400);
  });

  it("should return 400 when genre is empty", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "New Game",
        genre: " ",
      });

    expect(response.status).toBe(400);
  });
  it("should return 400 when genre is one character", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "New Game",
        genre: "A",
      });

    expect(response.status).toBe(400);
  });

  it("should return 400 when title is number", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: 5,
        genre: "ACtion",
      });

    expect(response.status).toBe(400);
  });
  it("should return 400 when genre is number", async () => {
    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "New Game",
        genre: 3,
      });

    expect(response.status).toBe(400);
  });
  it("should return 404 for invalid route", async () => {
    const response = await request(app)
      .post("/game")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "New Game", genre: "Puzzle" });

    expect(response.status).toBe(404);
  });
  it("should not create game in database when request is invalid", async () => {
    const beforeCount = await Game.countDocuments({ userId });

    const response = await request(app)
      .post("/games")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: " ",
        genre: "Action",
      });

    expect(response.status).toBe(400);

    const afterCount = await Game.countDocuments({ userId });

    expect(afterCount).toBe(beforeCount);
  });
  afterAll(async () => {
    await Game.deleteMany({ userId });
    await User.deleteMany({ _id: userId });
  });
});
