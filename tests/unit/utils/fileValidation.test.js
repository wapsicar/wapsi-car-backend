const {
  sanitizeFileName,
  validateFileMetadata,
  validateFileSignature
} = require("../../../src/utils/fileValidation");

describe("file validation", () => {
  test("sanitizes path components and unsafe filename characters", () => {
    expect(sanitizeFileName("../../My passport (final).PDF"))
      .toBe("My-passport-final.pdf");
  });

  test("requires MIME type and extension to agree", () => {
    expect(validateFileMetadata({
      originalname: "photo.pdf",
      mimetype: "image/jpeg",
      size: 10
    })).toEqual(expect.objectContaining({
      valid: false,
      errorCode: "FILE_EXTENSION_MISMATCH"
    }));
  });

  test.each([
    [Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg"],
    [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png"],
    [Buffer.from("%PDF-1.7"), "application/pdf"],
    [Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")]), "image/webp"]
  ])("accepts a valid %s signature", (buffer, mimeType) => {
    expect(validateFileSignature(buffer, mimeType)).toBe(true);
  });

  test("rejects content spoofed as an allowed MIME type", () => {
    expect(validateFileSignature(Buffer.from("malicious"), "application/pdf"))
      .toBe(false);
  });
});
