"use strict";
const mockRepository = {
  countRecentRequests: jest.fn(), invalidateActiveByMobileAndPurpose: jest.fn(), create: jest.fn()
};
const mockSendSms = jest.fn();
jest.mock("../../../src/modules/auth/repositories/otp.repository", () => mockRepository);
jest.mock("../../../src/services/sms.service", () => ({ sendSms: mockSendSms }));
const service = require("../../../src/modules/auth/services/otp.service");

describe("OTP production delivery", () => {
  const previousNodeEnv = process.env.NODE_ENV;
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NODE_ENV = "production";
    mockRepository.countRecentRequests.mockResolvedValue(0);
    mockRepository.invalidateActiveByMobileAndPurpose.mockResolvedValue(1);
    mockRepository.create.mockResolvedValue({ id: 42 });
    mockSendSms.mockResolvedValue({ status: "sent" });
  });
  afterAll(() => { process.env.NODE_ENV = previousNodeEnv; });

  test("sends the code and never returns it in production", async () => {
    const result = await service.sendOtp({ mobile: "+923001234567", purpose: "login" });
    expect(mockSendSms).toHaveBeenCalledWith(expect.objectContaining({ to: "+923001234567", message: expect.stringMatching(/^\d{6} is your Wapsi Car/) }));
    expect(result.development_otp).toBeUndefined();
  });

  test("invalidates the code when delivery fails", async () => {
    mockSendSms.mockRejectedValue(new Error("provider unavailable"));
    await expect(service.sendOtp({ mobile: "+923001234567", purpose: "login" })).rejects.toThrow("provider unavailable");
    expect(mockRepository.invalidateActiveByMobileAndPurpose).toHaveBeenCalledTimes(2);
  });
});
