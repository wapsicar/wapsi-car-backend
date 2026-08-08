"use strict";

const crypto = require("crypto");
const path = require("path");
const {
  ALLOWED_FILE_TYPES,
  sanitizeFileName
} = require("./fileValidation");

const STORAGE_SEGMENT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

const normalizeStorageKey = (value) => {
  if (typeof value !== "string") {
    throw new TypeError("Storage key must be a string");
  }

  if (/^[\\/]|[\\/]$/.test(value)) {
    throw new TypeError("Storage key is invalid");
  }

  const normalized = value.replace(/\\/g, "/");
  const segments = normalized.split("/");

  if (
    !normalized ||
    normalized.length > 512 ||
    segments.some((segment) => !STORAGE_SEGMENT_PATTERN.test(segment))
  ) {
    throw new TypeError("Storage key is invalid");
  }

  return segments.join("/");
};

const resolveLocalPath = (root, key) => {
  const resolvedRoot = path.resolve(root);
  const resolvedPath = path.resolve(resolvedRoot, ...normalizeStorageKey(key).split("/"));

  if (!resolvedPath.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new TypeError("Storage key escapes the configured root");
  }

  return resolvedPath;
};

const buildObjectKey = ({
  directory = "files",
  originalName,
  mimeType,
  date = new Date(),
  id = crypto.randomUUID()
}) => {
  const definition = ALLOWED_FILE_TYPES[mimeType];

  if (!definition) {
    throw new TypeError("Unsupported object MIME type");
  }

  const timestamp = date instanceof Date ? date : new Date(date);

  if (Number.isNaN(timestamp.getTime())) {
    throw new TypeError("Object storage date is invalid");
  }

  const safeDirectory = normalizeStorageKey(directory);
  const safeId = String(id).toLowerCase();

  if (!/^[a-f0-9-]{16,64}$/.test(safeId)) {
    throw new TypeError("Object storage identifier is invalid");
  }

  const safeOriginalName = sanitizeFileName(originalName);
  const originalExtension = path.extname(safeOriginalName).toLowerCase();
  const extension = definition.extensions.includes(originalExtension)
    ? originalExtension
    : definition.extensions[0];

  return normalizeStorageKey([
    safeDirectory,
    String(timestamp.getUTCFullYear()),
    String(timestamp.getUTCMonth() + 1).padStart(2, "0"),
    `${safeId}${extension}`
  ].join("/"));
};

module.exports = {
  STORAGE_SEGMENT_PATTERN,
  normalizeStorageKey,
  resolveLocalPath,
  buildObjectKey
};
