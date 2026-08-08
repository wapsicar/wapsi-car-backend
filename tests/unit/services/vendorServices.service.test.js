jest.mock("../../../src/modules/vendors/repositories/vendor.repository", () => ({ findById: jest.fn() }));
jest.mock("../../../src/modules/vendors/repositories/vendorServices.repository", () => ({ findAll: jest.fn(), replace: jest.fn() }));
jest.mock("../../../src/modules/service-catalog/repositories/service.repository", () => ({ findActiveByIds: jest.fn() }));
jest.mock("../../../src/services/transaction.service", () => ({
  runInTransaction: jest.fn((callback) => callback({ transaction: true }))
}));

const vendorRepository = require("../../../src/modules/vendors/repositories/vendor.repository");
const repository = require("../../../src/modules/vendors/repositories/vendorServices.repository");
const catalog = require("../../../src/modules/service-catalog/repositories/service.repository");
const service = require("../../../src/modules/vendors/services/vendorServices.service");

describe("vendor services assignment", () => {
  beforeEach(() => jest.clearAllMocks());

  test("replaces assignments transactionally after one batch validation", async () => {
    vendorRepository.findById.mockResolvedValue({ id: 4 });
    catalog.findActiveByIds.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    repository.findAll.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    await expect(service.replace(4, [1, 2])).resolves.toHaveLength(2);
    expect(catalog.findActiveByIds).toHaveBeenCalledTimes(1);
    expect(repository.replace).toHaveBeenCalledWith({ transaction: true }, 4, [1, 2]);
  });

  test("rejects assignments containing inactive service IDs", async () => {
    vendorRepository.findById.mockResolvedValue({ id: 4 });
    catalog.findActiveByIds.mockResolvedValue([{ id: 1 }]);
    await expect(service.replace(4, [1, 2]))
      .rejects.toMatchObject({ errorCode: "INVALID_SERVICE_ID" });
    expect(repository.replace).not.toHaveBeenCalled();
  });
});
