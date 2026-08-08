jest.mock("../../../src/jobs/expireOtpCodes.job", () => ({ run: jest.fn() })); jest.mock("../../../src/jobs/refreshTokenCleanup.job", () => ({ run: jest.fn() }));
const otp = require("../../../src/jobs/expireOtpCodes.job"); const tokens = require("../../../src/jobs/refreshTokenCleanup.job"); const { processMaintenance } = require("../../../src/workers/maintenance.worker");
describe("maintenance worker", () => { beforeEach(() => jest.clearAllMocks()); test("runs OTP cleanup", async () => { otp.run.mockResolvedValue(3); await expect(processMaintenance({ name: "otp-cleanup" })).resolves.toEqual({ deleted: 3 }); });
  test("runs refresh-token cleanup", async () => { tokens.run.mockResolvedValue(4); await expect(processMaintenance({ name: "refresh-token-cleanup" })).resolves.toEqual({ deleted: 4 }); });
  test("rejects unknown maintenance jobs", async () => expect(processMaintenance({ name: "unknown" })).rejects.toThrow("Unsupported")); });
