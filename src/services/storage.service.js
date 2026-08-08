"use strict";

const fs = require("fs/promises");
const path = require("path");
const {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client
} = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const storageConfig = require("../config/storage");
const AppError = require("../utils/AppError");
const {
  sanitizeFileName,
  validateFileMetadata,
  validateFileSignature
} = require("../utils/fileValidation");
const {
  buildObjectKey,
  normalizeStorageKey,
  resolveLocalPath
} = require("../utils/objectStorage");

let s3Client = null;

const getS3Client = () => {
  if (storageConfig.driver !== "s3") {
    throw new AppError("S3 storage is not enabled", 503, "STORAGE_UNAVAILABLE");
  }

  if (!s3Client) {
    const { s3 } = storageConfig;
    s3Client = new S3Client({
      region: s3.region,
      endpoint: s3.endpoint || undefined,
      forcePathStyle: Boolean(s3.endpoint),
      credentials: s3.accessKeyId && s3.secretAccessKey
        ? {
            accessKeyId: s3.accessKeyId,
            secretAccessKey: s3.secretAccessKey
          }
        : undefined
    });
  }

  return s3Client;
};

const assertValidFile = (file) => {
  const metadata = validateFileMetadata(file, {
    maxFileSizeBytes: storageConfig.maxFileSizeBytes
  });

  if (!metadata.valid) {
    throw new AppError(metadata.message, 415, metadata.errorCode);
  }

  if (!validateFileSignature(file.buffer, file.mimetype)) {
    throw new AppError(
      "File content does not match its declared type",
      415,
      "FILE_SIGNATURE_MISMATCH"
    );
  }
};

const saveLocal = async (key, buffer) => {
  const destination = resolveLocalPath(storageConfig.uploadRoot, key);
  await fs.mkdir(path.dirname(destination), { recursive: true });

  try {
    await fs.writeFile(destination, buffer, { flag: "wx", mode: 0o640 });
  } catch (error) {
    if (error.code === "EEXIST") {
      throw new AppError("Storage key collision", 409, "STORAGE_KEY_COLLISION");
    }

    throw error;
  }
};

const saveS3 = async (key, file) => {
  await getS3Client().send(new PutObjectCommand({
    Bucket: storageConfig.s3.bucket,
    Key: key,
    Body: file.buffer,
    ContentType: file.mimetype,
    ContentLength: file.size,
    ServerSideEncryption: "AES256",
    Metadata: {
      "original-name": sanitizeFileName(file.originalname)
    }
  }));
};

const uploadFile = async (file, { directory = "files" } = {}) => {
  assertValidFile(file);
  const key = buildObjectKey({
    directory,
    originalName: file.originalname,
    mimeType: file.mimetype
  });

  if (storageConfig.driver === "local") {
    await saveLocal(key, file.buffer);
  } else {
    await saveS3(key, file);
  }

  return {
    driver: storageConfig.driver,
    key,
    size: file.size,
    mimeType: file.mimetype,
    originalName: sanitizeFileName(file.originalname)
  };
};

const saveGeneratedFile = async (file, { directory = "generated" } = {}) => {
  const allowed = new Set(["application/pdf", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]);
  if (!file || !Buffer.isBuffer(file.buffer) || !allowed.has(file.mimetype) || file.buffer.length === 0) throw new AppError("Invalid generated file", 500, "INVALID_GENERATED_FILE");
  const key = buildObjectKey({ directory, originalName: sanitizeFileName(file.originalname), mimeType: file.mimetype });
  if (storageConfig.driver === "local") await saveLocal(key, file.buffer); else await saveS3(key, { ...file, size: file.buffer.length });
  return { driver: storageConfig.driver, key, size: file.buffer.length, mimeType: file.mimetype, originalName: sanitizeFileName(file.originalname) };
};

const deleteFile = async (key) => {
  const normalizedKey = normalizeStorageKey(key);

  if (storageConfig.driver === "s3") {
    await getS3Client().send(new DeleteObjectCommand({
      Bucket: storageConfig.s3.bucket,
      Key: normalizedKey
    }));
    return true;
  }

  try {
    await fs.unlink(resolveLocalPath(storageConfig.uploadRoot, normalizedKey));
    return true;
  } catch (error) {
    if (error.code === "ENOENT") {
      return false;
    }

    throw error;
  }
};

const readFile = async (key) => {
  if (storageConfig.driver !== "local") {
    throw new AppError("Direct reads are only available for local storage", 400, "INVALID_STORAGE_OPERATION");
  }

  return fs.readFile(resolveLocalPath(storageConfig.uploadRoot, key));
};

const createSignedDownloadUrl = async (key, expiresInSeconds = 300) => {
  if (storageConfig.driver !== "s3") {
    throw new AppError("Signed URLs require S3 storage", 400, "INVALID_STORAGE_OPERATION");
  }

  const expiresIn = Number(expiresInSeconds);

  if (!Number.isSafeInteger(expiresIn) || expiresIn < 60 || expiresIn > 3600) {
    throw new RangeError("Signed URL expiry must be between 60 and 3600 seconds");
  }

  return getSignedUrl(
    getS3Client(),
    new GetObjectCommand({
      Bucket: storageConfig.s3.bucket,
      Key: normalizeStorageKey(key)
    }),
    { expiresIn }
  );
};

const closeStorage = () => {
  s3Client?.destroy();
  s3Client = null;
};

module.exports = {
  getS3Client,
  uploadFile,
  saveGeneratedFile,
  deleteFile,
  readFile,
  createSignedDownloadUrl,
  closeStorage
};
