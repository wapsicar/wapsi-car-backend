"use strict";

const path = require("path");

const ALLOWED_FILE_TYPES = Object.freeze({
  "image/jpeg": Object.freeze({
    extensions: Object.freeze([".jpg", ".jpeg"]),
    signatures: Object.freeze([[0xff, 0xd8, 0xff]])
  }),
  "image/png": Object.freeze({
    extensions: Object.freeze([".png"]),
    signatures: Object.freeze([[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]])
  }),
  "image/webp": Object.freeze({
    extensions: Object.freeze([".webp"]),
    signatures: Object.freeze([[0x52, 0x49, 0x46, 0x46]])
  }),
  "application/pdf": Object.freeze({
    extensions: Object.freeze([".pdf"]),
    signatures: Object.freeze([[0x25, 0x50, 0x44, 0x46, 0x2d]])
  })
});

const ALLOWED_MIME_TYPES = Object.freeze(Object.keys(ALLOWED_FILE_TYPES));

const sanitizeFileName = (value = "file") => {
  const rawExtension = path.extname(String(value));
  const extension = rawExtension.toLowerCase();
  const baseName = path.basename(String(value), rawExtension)
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "")
    .slice(0, 100) || "file";

  return `${baseName}${extension.replace(/[^.A-Za-z0-9]/g, "")}`;
};

const hasSignature = (buffer, signature, offset = 0) => signature.every(
  (byte, index) => buffer[offset + index] === byte
);

const validateFileSignature = (buffer, mimeType) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return false;
  }

  const definition = ALLOWED_FILE_TYPES[mimeType];

  if (!definition) {
    return false;
  }

  if (mimeType === "image/webp") {
    return buffer.length >= 12 &&
      hasSignature(buffer, definition.signatures[0]) &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP";
  }

  return definition.signatures.some((signature) => hasSignature(buffer, signature));
};

const validateFileMetadata = (
  file,
  { allowedMimeTypes = ALLOWED_MIME_TYPES, maxFileSizeBytes } = {}
) => {
  if (!file || typeof file !== "object") {
    return { valid: false, errorCode: "FILE_REQUIRED", message: "A file is required" };
  }

  if (!allowedMimeTypes.includes(file.mimetype)) {
    return {
      valid: false,
      errorCode: "UNSUPPORTED_FILE_TYPE",
      message: "Unsupported file type"
    };
  }

  const extension = path.extname(file.originalname || "").toLowerCase();
  const allowedExtensions = ALLOWED_FILE_TYPES[file.mimetype]?.extensions || [];

  if (!allowedExtensions.includes(extension)) {
    return {
      valid: false,
      errorCode: "FILE_EXTENSION_MISMATCH",
      message: "File extension does not match its declared type"
    };
  }

  if (maxFileSizeBytes && Number(file.size) > maxFileSizeBytes) {
    return { valid: false, errorCode: "FILE_TOO_LARGE", message: "File is too large" };
  }

  return { valid: true, errorCode: null, message: null };
};

module.exports = {
  ALLOWED_FILE_TYPES,
  ALLOWED_MIME_TYPES,
  sanitizeFileName,
  validateFileMetadata,
  validateFileSignature
};
