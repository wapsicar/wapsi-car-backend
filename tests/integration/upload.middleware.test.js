const express = require("express");
const request = require("supertest");
const {
  singleUpload,
  arrayUpload
} = require("../../src/middlewares/upload.middleware");

const createApp = () => {
  const app = express();

  app.post("/upload", ...singleUpload("document"), (req, res) => {
    res.status(200).json({
      name: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size
    });
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }

    return res.status(error.statusCode || 400).json({
      errorCode: error.errorCode || error.code,
      message: error.message
    });
  });

  return app;
};

describe("upload middleware", () => {
  test("rejects unsafe field configuration during route construction", () => {
    expect(() => singleUpload("../document")).toThrow("field name");
    expect(() => arrayUpload("documents", 0)).toThrow("positive integer");
  });

  test("accepts content whose extension, MIME type, and signature agree", async () => {
    const response = await request(createApp())
      .post("/upload")
      .attach("document", Buffer.from("%PDF-1.7\ncontent"), {
        filename: "My Document.PDF",
        contentType: "application/pdf"
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.objectContaining({
      name: "My-Document.pdf",
      mimeType: "application/pdf"
    }));
  });

  test("rejects spoofed content after multipart parsing", async () => {
    const response = await request(createApp())
      .post("/upload")
      .attach("document", Buffer.from("not really a PDF"), {
        filename: "document.pdf",
        contentType: "application/pdf"
      });

    expect(response.status).toBe(415);
    expect(response.body.errorCode).toBe("FILE_SIGNATURE_MISMATCH");
  });

  test("rejects mismatched filename extensions before accepting content", async () => {
    const response = await request(createApp())
      .post("/upload")
      .attach("document", Buffer.from([0xff, 0xd8, 0xff, 0xe0]), {
        filename: "photo.exe",
        contentType: "image/jpeg"
      });

    expect(response.status).toBe(415);
    expect(response.body.errorCode).toBe("FILE_EXTENSION_MISMATCH");
  });
});
