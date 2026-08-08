const path = require("path");
const {
  normalizeStorageKey,
  resolveLocalPath,
  buildObjectKey
} = require("../../../src/utils/objectStorage");

describe("object storage helpers", () => {
  test("builds deterministic normalized object keys", () => {
    expect(buildObjectKey({
      directory: "vendor-documents",
      originalName: "Passport.PDF",
      mimeType: "application/pdf",
      date: new Date("2026-08-08T12:00:00Z"),
      id: "12345678-1234-1234-1234-123456789abc"
    })).toBe(
      "vendor-documents/2026/08/12345678-1234-1234-1234-123456789abc.pdf"
    );
  });

  test.each(["../secret", "/absolute", "folder//file.pdf", "folder/..", "folder\\..\\file"])(
    "rejects unsafe storage key %p",
    (key) => expect(() => normalizeStorageKey(key)).toThrow("invalid")
  );

  test("resolves keys beneath the configured root", () => {
    const root = path.resolve("uploads");
    expect(resolveLocalPath(root, "docs/file.pdf"))
      .toBe(path.join(root, "docs", "file.pdf"));
  });
});
