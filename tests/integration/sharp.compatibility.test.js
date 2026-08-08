const sharp = require("sharp");

describe("Sharp runtime compatibility", () => {
  test("loads native libvips and processes an in-memory image", async () => {
    const png = await sharp(Buffer.from([255, 0, 0, 255]), {
      raw: {
        width: 1,
        height: 1,
        channels: 4
      }
    })
      .png()
      .toBuffer();

    const metadata = await sharp(png).metadata();

    expect(metadata).toEqual(expect.objectContaining({
      format: "png",
      width: 1,
      height: 1,
      channels: 4
    }));
  });
});
