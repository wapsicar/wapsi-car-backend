"use strict";

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const HTML_ENTITIES = Object.freeze({
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  nbsp: " ",
  quot: '"'
});

const decodeHtmlEntities = (value) => value.replace(
  /&(#(?:x[0-9a-f]+|\d+)|[a-z]+);/gi,
  (match, entity) => {
    if (entity[0] === "#") {
      const hexadecimal = entity[1]?.toLowerCase() === "x";
      const codePoint = Number.parseInt(entity.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);

      return Number.isSafeInteger(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : "";
    }

    return HTML_ENTITIES[entity.toLowerCase()] ?? match;
  }
);

const removeControlCharacters = (value) => Array.from(value)
  .filter((character) => {
    const codePoint = character.codePointAt(0);

    return codePoint === 9 || codePoint === 10 || codePoint === 13 || codePoint >= 32;
  })
  .join("");

const sanitizeString = (value) => removeControlCharacters(decodeHtmlEntities(
  String(value)
    .replace(/<(script|style|template|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<[^>]*>/g, "")
)).trim();

const sanitizeValue = (value) => {
  if (typeof value === "string") {
    return sanitizeString(value);
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (value && typeof value === "object" && !(value instanceof Date)) {
    const sanitized = {};

    for (const [key, nestedValue] of Object.entries(value)) {
      if (!UNSAFE_KEYS.has(key)) {
        sanitized[key] = sanitizeValue(nestedValue);
      }
    }

    return sanitized;
  }

  return value;
};

module.exports = {
  decodeHtmlEntities,
  removeControlCharacters,
  sanitizeString,
  sanitizeValue
};
