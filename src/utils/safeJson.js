"use strict";

const safeJsonParse = (value, fallback = null) => {
  if (typeof value !== "string") {
    return fallback;
  }

  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const safeJsonStringify = (value, fallback = null) => {
  const ancestors = [];

  try {
    const serialized = JSON.stringify(value, function replacer(key, currentValue) {
      if (typeof currentValue === "bigint") {
        return currentValue.toString();
      }

      if (currentValue && typeof currentValue === "object") {
        while (ancestors.length > 0 && ancestors.at(-1) !== this) {
          ancestors.pop();
        }

        if (ancestors.includes(currentValue)) {
          return "[Circular]";
        }

        ancestors.push(currentValue);
      }

      return currentValue;
    });

    return serialized === undefined ? fallback : serialized;
  } catch {
    return fallback;
  }
};

module.exports = {
  safeJsonParse,
  safeJsonStringify
};
