describe("Swagger Configuration", () => {
  afterEach(() => {
    jest.resetModules();
    jest.restoreAllMocks();
  });

  it("should use API_URL when it is available", () => {
    process.env.API_URL = "https://api.example.com";

    const { swaggerSpec } = require("../config/swagger");

    expect(swaggerSpec.servers[0].url).toBe(
      "https://api.example.com",
    );
  });

  it("should use default URL when API_URL is missing", () => {
    delete process.env.API_URL;

    const { swaggerSpec } = require("../config/swagger");

    expect(swaggerSpec.servers[0].url).toBe(
      "http://localhost:5000",
    );
  });
});