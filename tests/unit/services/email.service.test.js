jest.mock("nodemailer", () => ({
  createTransport: jest.fn()
}));
jest.mock("../../../src/config/environment", () => ({
  email: {
    host: "smtp.example.com",
    port: 465,
    secure: true,
    user: "mailer",
    password: "secret",
    from: "Wapsi Car <no-reply@example.com>"
  }
}));
jest.mock("../../../src/config/logger", () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
}));

const nodemailer = require("nodemailer");
const emailService = require("../../../src/services/email.service");

describe("email service", () => {
  const mockTransport = {
    verify: jest.fn(),
    sendMail: jest.fn(),
    close: jest.fn()
  };

  beforeEach(async () => {
    await emailService.closeTransport();
    jest.clearAllMocks();
    nodemailer.createTransport.mockReturnValue(mockTransport);
    mockTransport.verify.mockResolvedValue(true);
    mockTransport.sendMail.mockResolvedValue({
      messageId: "message-1",
      accepted: ["user@example.com"],
      rejected: [],
      response: "250 OK"
    });
  });

  test("creates a hardened lazy SMTP transport", async () => {
    await expect(emailService.verifyConnection()).resolves.toBe(true);
    expect(nodemailer.createTransport).toHaveBeenCalledWith(expect.objectContaining({
      host: "smtp.example.com",
      secure: true,
      disableFileAccess: true,
      disableUrlAccess: true,
      tls: expect.objectContaining({ rejectUnauthorized: true })
    }));
  });

  test("sends normalized mail without exposing transport internals", async () => {
    await expect(emailService.sendEmail({
      to: " user@example.com ",
      subject: "Booking confirmed",
      text: "Your booking is confirmed"
    })).resolves.toEqual({
      messageId: "message-1",
      accepted: ["user@example.com"],
      rejected: [],
      response: "250 OK"
    });

    expect(mockTransport.sendMail).toHaveBeenCalledWith(expect.objectContaining({
      to: ["user@example.com"],
      disableFileAccess: true,
      disableUrlAccess: true
    }));
  });

  test.each([
    { to: "victim@example.com\r\nBcc: attacker@example.com", subject: "Safe", text: "x" },
    { to: "victim@example.com", subject: "Safe\nBcc: attacker@example.com", text: "x" },
    {
      to: "victim@example.com",
      subject: "Safe",
      text: "x",
      headers: { "X-Test": "ok\r\nBcc: attacker@example.com" }
    }
  ])("rejects CRLF header injection", async (message) => {
    await expect(emailService.sendEmail(message)).rejects.toEqual(
      expect.objectContaining({ statusCode: 422, errorCode: "EMAIL_VALIDATION_ERROR" })
    );
    expect(mockTransport.sendMail).not.toHaveBeenCalled();
  });

  test("rejects malformed recipient addresses and header names", async () => {
    await expect(emailService.sendEmail({
      to: "not-an-email",
      subject: "Safe",
      text: "x"
    })).rejects.toMatchObject({ errorCode: "EMAIL_VALIDATION_ERROR" });

    await expect(emailService.sendEmail({
      to: "user@example.com",
      subject: "Safe",
      text: "x",
      headers: { "Invalid Header": "value" }
    })).rejects.toMatchObject({ errorCode: "EMAIL_VALIDATION_ERROR" });
  });
});
