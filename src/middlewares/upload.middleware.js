"use strict";

const multer = require("multer");
const storageConfig = require("../config/storage");
const AppError = require("../utils/AppError");
const {
  ALLOWED_MIME_TYPES,
  sanitizeFileName,
  validateFileMetadata,
  validateFileSignature
} = require("../utils/fileValidation");

const fileFilter = (req, file, callback) => {
  const result = validateFileMetadata(file, {
    maxFileSizeBytes: storageConfig.maxFileSizeBytes
  });

  if (!result.valid) {
    return callback(new AppError(result.message, 415, result.errorCode));
  }

  file.originalname = sanitizeFileName(file.originalname);
  return callback(null, true);
};

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: {
    fileSize: storageConfig.maxFileSizeBytes,
    files: storageConfig.maxFilesPerRequest,
    fields: storageConfig.maxFieldsPerRequest,
    fieldSize: storageConfig.maxFieldSizeBytes,
    parts: storageConfig.maxFilesPerRequest + storageConfig.maxFieldsPerRequest
  }
});

const collectFiles = (req) => {
  if (req.file) {
    return [req.file];
  }

  if (Array.isArray(req.files)) {
    return req.files;
  }

  if (req.files && typeof req.files === "object") {
    return Object.values(req.files).flat();
  }

  return [];
};

const verifyUploadedFiles = (req, res, next) => {
  try {
    for (const file of collectFiles(req)) {
      if (!validateFileSignature(file.buffer, file.mimetype)) {
        throw new AppError(
          "File content does not match its declared type",
          415,
          "FILE_SIGNATURE_MISMATCH"
        );
      }
    }

    return next();
  } catch (error) {
    return next(error);
  }
};

const normalizeFieldName = (fieldName) => {
  if (typeof fieldName !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(fieldName)) {
    throw new TypeError("Upload field name is invalid");
  }

  return fieldName;
};

const normalizeMaxCount = (value) => {
  const count = Number(value);

  if (!Number.isSafeInteger(count) || count <= 0) {
    throw new TypeError("Upload file count must be a positive integer");
  }

  return Math.min(count, storageConfig.maxFilesPerRequest);
};

const singleUpload = (fieldName) => [
  upload.single(normalizeFieldName(fieldName)),
  verifyUploadedFiles
];
const arrayUpload = (fieldName, maxCount = storageConfig.maxFilesPerRequest) => [
  upload.array(normalizeFieldName(fieldName), normalizeMaxCount(maxCount)),
  verifyUploadedFiles
];
const fieldsUpload = (fields) => {
  if (!Array.isArray(fields) || fields.length === 0) {
    throw new TypeError("At least one upload field is required");
  }

  const normalizedFields = fields.map(({ name, maxCount = 1 }) => ({
    name: normalizeFieldName(name),
    maxCount: normalizeMaxCount(maxCount)
  }));

  return [upload.fields(normalizedFields), verifyUploadedFiles];
};

module.exports = {
  ALLOWED_MIME_TYPES,
  upload,
  fileFilter,
  normalizeFieldName,
  normalizeMaxCount,
  verifyUploadedFiles,
  singleUpload,
  arrayUpload,
  fieldsUpload
};
