"use strict";

const nodemailer = require("nodemailer");
const environment = require("../config/environment");
const logger = require("../config/logger");
const AppError = require("../utils/AppError");

let transporter = null;

const assertSafeHeader = (value, fieldName, maxLength = 998) => {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(`${fieldName} is required`, 422, "EMAIL_VALIDATION_ERROR");
  }

  const normalized = value.trim();

  if (/\r|\n/.test(normalized) || normalized.length > maxLength) {
    throw new AppError(`${fieldName} is invalid`, 422, "EMAIL_VALIDATION_ERROR");
  }

  return normalized;
};

const isValidMailbox = (value) => {
  const match = value.match(/^(?:[^<>]{1,200}\s*)?<([^<>\s]+)>$|^([^<>\s]+)$/);
  const address = match?.[1] || match?.[2] || "";

  return /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i
    .test(address);
};

const normalizeMailbox = (value, fieldName) => {
  const mailbox = assertSafeHeader(value, fieldName, 320);

  if (!isValidMailbox(mailbox)) {
    throw new AppError(`${fieldName} is invalid`, 422, "EMAIL_VALIDATION_ERROR");
  }

  return mailbox;
};

const normalizeRecipients = (value, fieldName = "Email recipient") => {
  const recipients = (Array.isArray(value) ? value : [value])
    .flat()
    .map((recipient) => normalizeMailbox(recipient, fieldName));

  if (recipients.length === 0 || recipients.length > 50) {
    throw new AppError(
      `${fieldName} count must be between 1 and 50`,
      422,
      "EMAIL_VALIDATION_ERROR"
    );
  }

  return recipients;
};

const assertConfigured = () => {
  const required = [
    ["SMTP host", environment.email.host],
    ["SMTP sender", environment.email.from]
  ];
  const missing = required.filter(([, value]) => !value).map(([name]) => name);

  if (missing.length > 0) {
    throw new AppError(
      `Email service is not configured: ${missing.join(", ")}`,
      503,
      "EMAIL_SERVICE_UNAVAILABLE"
    );
  }
};

const createTransport = () => {
  assertConfigured();

  return nodemailer.createTransport({
    host: environment.email.host,
    port: environment.email.port,
    secure: environment.email.secure,
    pool: true,
    auth: environment.email.user
      ? {
          user: environment.email.user,
          pass: environment.email.password
        }
      : undefined,
    disableFileAccess: true,
    disableUrlAccess: true,
    tls: {
      rejectUnauthorized: true,
      servername: environment.email.host
    }
  });
};

const getTransport = () => {
  if (!transporter) {
    transporter = createTransport();
  }

  return transporter;
};

const verifyConnection = async () => {
  await getTransport().verify();
  return true;
};

const sendEmail = async ({
  to,
  subject,
  text,
  html,
  cc,
  bcc,
  replyTo,
  headers
}) => {
  const recipients = normalizeRecipients(to);
  const normalizedSubject = assertSafeHeader(subject, "Email subject", 255);

  if (
    (typeof text !== "string" || !text.trim()) &&
    (typeof html !== "string" || !html.trim())
  ) {
    throw new AppError(
      "Email text or HTML content is required",
      422,
      "EMAIL_VALIDATION_ERROR"
    );
  }

  if (headers !== undefined && (headers === null || typeof headers !== "object" || Array.isArray(headers))) {
    throw new AppError("Email headers are invalid", 422, "EMAIL_VALIDATION_ERROR");
  }

  const safeHeaders = {};

  for (const [name, value] of Object.entries(headers || {})) {
    const safeName = assertSafeHeader(name, "Email header name", 78);

    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(safeName)) {
      throw new AppError(
        "Email header name is invalid",
        422,
        "EMAIL_VALIDATION_ERROR"
      );
    }

    safeHeaders[safeName] = assertSafeHeader(String(value), "Email header value");
  }

  const result = await getTransport().sendMail({
    from: normalizeMailbox(environment.email.from, "SMTP sender"),
    to: recipients,
    cc: cc === undefined ? undefined : normalizeRecipients(cc, "CC recipient"),
    bcc: bcc === undefined ? undefined : normalizeRecipients(bcc, "BCC recipient"),
    replyTo: replyTo === undefined
      ? undefined
      : normalizeMailbox(replyTo, "Reply-To"),
    subject: normalizedSubject,
    text: typeof text === "string" ? text : undefined,
    html: typeof html === "string" ? html : undefined,
    headers: safeHeaders,
    disableFileAccess: true,
    disableUrlAccess: true
  });

  logger.info({
    messageId: result.messageId || null,
    acceptedCount: Array.isArray(result.accepted) ? result.accepted.length : 0,
    rejectedCount: Array.isArray(result.rejected) ? result.rejected.length : 0
  }, "Email sent");

  return {
    messageId: result.messageId || null,
    accepted: result.accepted || [],
    rejected: result.rejected || [],
    response: result.response || null
  };
};

const closeTransport = async () => {
  if (transporter && typeof transporter.close === "function") {
    transporter.close();
  }

  transporter = null;
};

module.exports = {
  assertSafeHeader,
  isValidMailbox,
  normalizeMailbox,
  normalizeRecipients,
  verifyConnection,
  sendEmail,
  closeTransport
};
