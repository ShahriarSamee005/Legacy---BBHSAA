import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { PhotoRejectedError, reencodeCutout, reencodeOriginal } = await import("./photo-processing");

const solid = (width: number, height: number, alpha = 1) =>
  sharp({ create: { width, height, channels: 4, background: { r: 30, g: 90, b: 160, alpha } } });

describe("reencodeOriginal (schema.md 8)", () => {
  it("makes a WebP no bigger than 1600 px", async () => {
    const input = await solid(2400, 1800).jpeg().toBuffer();
    const output = await reencodeOriginal(input);
    const meta = await sharp(output).metadata();
    expect(meta.format).toBe("webp");
    expect(Math.max(meta.width!, meta.height!)).toBe(1600);
  });

  it("never enlarges a small photo", async () => {
    const output = await reencodeOriginal(await solid(400, 300).png().toBuffer());
    const meta = await sharp(output).metadata();
    expect([meta.width, meta.height]).toEqual([400, 300]);
  });

  it("drops metadata such as EXIF", async () => {
    const input = await solid(800, 600)
      .jpeg()
      .withExif({ IFD0: { Copyright: "secret", Artist: "someone" } })
      .toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();
    expect((await sharp(await reencodeOriginal(input)).metadata()).exif).toBeUndefined();
  });

  it("turns the photo upright from its EXIF orientation", async () => {
    // stored 800 × 600 with "rotate 90°": shown 600 × 800
    const input = await solid(800, 600).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    const meta = await sharp(await reencodeOriginal(input)).metadata();
    expect([meta.width, meta.height]).toEqual([600, 800]);
  });

  it("refuses something that isn't an image", async () => {
    await expect(reencodeOriginal(Buffer.from("not a photo"))).rejects.toBeInstanceOf(
      PhotoRejectedError,
    );
  });

  it("refuses other image formats", async () => {
    const gif = await solid(50, 50).gif().toBuffer();
    await expect(reencodeOriginal(gif)).rejects.toThrow("Use a JPG or PNG photo.");
  });

  it("refuses an empty file", async () => {
    await expect(reencodeOriginal(Buffer.alloc(0))).rejects.toBeInstanceOf(PhotoRejectedError);
  });
});

describe("reencodeCutout (schema.md 8)", () => {
  it("keeps transparency and limits to 1200 px", async () => {
    const input = await solid(1600, 1600, 0.5).png().toBuffer();
    const output = await reencodeCutout(input);
    const meta = await sharp(output).metadata();
    expect(meta.format).toBe("png");
    expect(meta.hasAlpha).toBe(true);
    expect(meta.width).toBe(1200);
  });

  it("refuses a cut-out that isn't a transparent PNG", async () => {
    const jpeg = await solid(600, 600).jpeg().toBuffer();
    await expect(reencodeCutout(jpeg)).rejects.toThrow("transparent PNG");
    const opaque = await sharp({
      create: { width: 60, height: 60, channels: 3, background: "#123456" },
    })
      .png()
      .toBuffer();
    await expect(reencodeCutout(opaque)).rejects.toThrow("transparent PNG");
  });
});
