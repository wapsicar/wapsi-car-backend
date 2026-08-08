jest.mock("../../../src/config/firebase", () => ({
  getFirebaseMessaging: jest.fn()
}));
jest.mock("../../../src/config/logger", () => ({
  error: jest.fn()
}));

const firebase = require("../../../src/config/firebase");
const service = require("../../../src/services/firebase.service");

describe("firebase service", () => {
  const messaging = {
    send: jest.fn(),
    sendEachForMulticast: jest.fn()
  };

  beforeEach(() => {
    jest.clearAllMocks();
    firebase.getFirebaseMessaging.mockReturnValue(messaging);
  });

  test("normalizes data values to FCM strings", () => {
    expect(service.normalizeData({
      bookingId: 42,
      active: true,
      metadata: { source: "api" }
    })).toEqual({
      bookingId: "42",
      active: "true",
      metadata: '{"source":"api"}'
    });
  });

  test("rejects oversized payload data and malformed tokens", () => {
    expect(() => service.normalizeData({ value: "x".repeat(5000) }))
      .toThrow("too large");
    expect(() => service.normalizeToken("contains whitespace"))
      .toThrow("invalid");
    expect(() => service.normalizeData({ value: 1n }))
      .toThrow("value is invalid");
    expect(() => service.normalizeImageUrl("http://example.com/image.png"))
      .toThrow("valid HTTPS URL");
  });

  test("sends a validated single-token message", async () => {
    messaging.send.mockResolvedValue("message-id");

    await expect(service.sendToToken({
      token: "valid-token_123",
      title: "Booking update",
      body: "Your driver has arrived",
      data: { bookingId: 42 }
    })).resolves.toBe("message-id");

    expect(messaging.send).toHaveBeenCalledWith(expect.objectContaining({
      token: "valid-token_123",
      data: { bookingId: "42" },
      android: { priority: "high" }
    }));
  });

  test("deduplicates multicast tokens and returns delivery counts", async () => {
    messaging.sendEachForMulticast.mockResolvedValue({
      successCount: 1,
      failureCount: 0,
      responses: [{ success: true }]
    });

    await expect(service.sendToTokens({
      tokens: ["token-1", "token-1"],
      title: "Update",
      body: "Updated"
    })).resolves.toMatchObject({ successCount: 1, failureCount: 0 });

    expect(messaging.sendEachForMulticast.mock.calls[0][0].tokens)
      .toEqual(["token-1"]);
  });

  test("normalizes provider failures without leaking provider messages", async () => {
    messaging.send.mockRejectedValue(Object.assign(new Error("credential detail"), {
      code: "messaging/internal-error"
    }));

    await expect(service.sendToToken({
      token: "token-1",
      title: "Update",
      body: "Updated"
    })).rejects.toMatchObject({
      statusCode: 502,
      errorCode: "PUSH_DELIVERY_FAILED",
      message: "Push notification delivery failed",
      providerCode: "messaging/internal-error"
    });
  });
});
