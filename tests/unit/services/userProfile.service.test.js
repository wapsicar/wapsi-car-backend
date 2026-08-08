jest.mock("../../../src/modules/users/repositories/user.repository", () => ({ findById: jest.fn(), findDuplicate: jest.fn(), update: jest.fn() }));
jest.mock("../../../src/modules/users/repositories/userAddress.repository", () => ({ findAll: jest.fn() }));
const repository = require("../../../src/modules/users/repositories/user.repository");
const addresses = require("../../../src/modules/users/repositories/userAddress.repository");
const service = require("../../../src/modules/users/services/userProfile.service");
describe("user profile service", () => {
  beforeEach(() => jest.clearAllMocks());
  test("returns profile with owned addresses", async () => {
    repository.findById.mockResolvedValue({ id: 4, full_name: "User" });
    addresses.findAll.mockResolvedValue([{ id: 2, user_id: 4 }]);
    await expect(service.getProfile(4)).resolves.toMatchObject({ id: 4, addresses: [{ id: 2, user_id: 4 }] });
  });
  test("rejects duplicate contact details", async () => {
    repository.findById.mockResolvedValue({ id: 4, mobile: "03001234567", email: null });
    repository.findDuplicate.mockResolvedValue({ id: 5 });
    await expect(service.updateProfile(4, { email: "used@example.com" }))
      .rejects.toMatchObject({ errorCode: "USER_ALREADY_EXISTS" });
  });
});
