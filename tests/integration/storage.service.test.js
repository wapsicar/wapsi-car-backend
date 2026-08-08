const fs = require("fs/promises");
const path = require("path");

jest.mock("../../src/config/storage", () => ({
  driver: "local",
  uploadRoot: require("path").resolve(process.cwd(), "tests", ".tmp-storage"),
  maxFileSizeBytes: 1024 * 1024,
  s3: {}
}));

const storageConfig = require("../../src/config/storage");
const storage = require("../../src/services/storage.service");

describe("local storage service", () => {
  beforeEach(async () => {
    await fs.rm(storageConfig.uploadRoot, { recursive: true, force: true });
  });

  afterAll(async () => {
    await fs.rm(storageConfig.uploadRoot, { recursive: true, force: true });
  });

  test("persists, reads, and deletes validated content beneath its root", async () => {
    const buffer = Buffer.from("%PDF-1.7\ncontent");
    const result = await storage.uploadFile({
      buffer,
      size: buffer.length,
      mimetype: "application/pdf",
      originalname: "Driver ID.PDF"
    }, { directory: "driver-documents" });

    expect(result).toEqual(expect.objectContaining({
      driver: "local",
      mimeType: "application/pdf",
      originalName: "Driver-ID.pdf"
    }));
    expect(path.resolve(storageConfig.uploadRoot, ...result.key.split("/")))
      .toContain(storageConfig.uploadRoot);
    await expect(storage.readFile(result.key)).resolves.toEqual(buffer);
    await expect(storage.deleteFile(result.key)).resolves.toBe(true);
    await expect(storage.deleteFile(result.key)).resolves.toBe(false);
  });

  test("rejects traversal and spoofed content", async () => {
    await expect(storage.readFile("../.env")).rejects.toThrow("invalid");
    await expect(storage.uploadFile({
      buffer: Buffer.from("not a pdf"),
      size: 9,
      mimetype: "application/pdf",
      originalname: "document.pdf"
    })).rejects.toMatchObject({ errorCode: "FILE_SIGNATURE_MISMATCH" });
  });
});
