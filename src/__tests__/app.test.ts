import request from "supertest";
import app from "../app";

describe("GET /", () => {
  it("should return API running message", async () => {
    const response = await request(app).get("/");

    expect(response.statusCode).toBe(200);
    expect(response.text).toBe("Gaming Library api is running!");
  });
});
