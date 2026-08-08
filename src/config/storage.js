"use strict";

const path = require("path");
const environment = require("./environment");

const uploadRoot = path.resolve(process.cwd(), environment.upload.path);
const maxFileSizeBytes = Math.max(
  1,
  Math.floor(environment.upload.maxFileSizeMb * 1024 * 1024)
);
const supportedDrivers = new Set(["local", "s3"]);

if (!supportedDrivers.has(environment.upload.driver)) {
  throw new Error("UPLOAD_DRIVER must be either local or s3");
}

if (
  environment.upload.driver === "s3" &&
  (!environment.storage.region || !environment.storage.bucket)
) {
  throw new Error("AWS_REGION and AWS_BUCKET are required for S3 storage");
}

module.exports = Object.freeze({
  driver: environment.upload.driver,
  uploadRoot,
  maxFileSizeBytes,
  maxFilesPerRequest: 10,
  maxFieldsPerRequest: 20,
  maxFieldSizeBytes: 1024 * 1024,
  s3: Object.freeze({
    accessKeyId: environment.storage.accessKeyId,
    secretAccessKey: environment.storage.secretAccessKey,
    region: environment.storage.region,
    bucket: environment.storage.bucket,
    endpoint: environment.storage.endpoint
  })
});
