import { Resend } from "resend";
import { sendEmail, testEmail } from "../utils/email";

jest.mock("resend", () => {
  return {
    Resend: jest.fn().mockImplementation(() => ({
      emails: {
        send: jest.fn(),
      },
    })),
  };
});
const mockSend = (Resend as jest.Mock).mock.results[0]?.value.emails
  .send as jest.Mock;

describe("Email Utility Tests", () => {
  beforeEach(() => {
    mockSend.mockClear();
  });
  it("should send email successfully", async () => {
    mockSend.mockResolvedValue({ data: { id: "test.email.id" }, error: null });

    const result = await sendEmail(
      "mockSend",
      "Gaming Library test",
      "Resend email service is working!",
    );

    expect(result.id).toEqual("test.email.id");
    expect(mockSend).toHaveBeenCalledWith({
      from: "Gaming Library <onboarding@resend.dev>",
      to: "mockSend",
      subject: "Gaming Library test",
      text: "Resend email service is working!",
    });
    expect(mockSend).toHaveBeenCalledTimes(1);
  });
  it("should send email successfully using testEmail", async () => {
    mockSend.mockResolvedValue({ data: { id: "test.email.id" }, error: null });

    const result = await testEmail();

    expect(result.id).toEqual("test.email.id");

    expect(mockSend).toHaveBeenCalledTimes(1);
  });

  it("should throw error when email sending fails", async () => {
    mockSend.mockResolvedValue({
      data: null,
      error: { message: "Email Service Failure" },
    });

    await expect(
      sendEmail(
        "mockSend",
        "Gaming Library Test",
        "Resend email service is working!",
      ),
    ).rejects.toThrow("Email Service Failure");
    expect(mockSend).toHaveBeenCalledTimes(1);
  });
  it("should throw error when email sending fails using testEmail", async () => {
    mockSend.mockResolvedValue({
      data: null,
      error: { message: "Email Service Failure" },
    });

    await expect(testEmail()).rejects.toThrow("Email Service Failure");
    expect(mockSend).toHaveBeenCalledTimes(1);
  });
  it("should propagate unexpected resend errors", async () => {
    mockSend.mockRejectedValue(new Error("Network Error"));
    await expect(
      sendEmail(
        "mockSend",
        "Gaming Library Test",
        "Resend email service is working!",
      ),
    ).rejects.toThrow("Network Error");
    expect(mockSend).toHaveBeenCalledTimes(1);
  });
  it("should propagate unexpected resend errors using testEmail", async () => {
    mockSend.mockRejectedValue(new Error("Network Error"));
    await expect(testEmail()).rejects.toThrow("Network Error");
    expect(mockSend).toHaveBeenCalledTimes(1);
  });
});
