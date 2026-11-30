import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { LARGE_WIDTH, MAX_UPLOAD_BYTES, processPhoto, processQrImage, THUMB_WIDTH } from "@/server/images";

async function jpegWithGps(width: number, height: number) {
  return sharp({ create: { width, height, channels: 3, background: "#e8c4c0" } })
    .jpeg()
    .withExif({
      IFD0: { Make: "TestPhone", Model: "X" },
      IFD3: { GPSLatitudeRef: "S", GPSLatitude: "20/1 10/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "57/1 30/1 0/1" },
    })
    .toBuffer();
}

describe("photo pipeline", () => {
  it("the test image really contains EXIF/GPS before processing", async () => {
    const meta = await sharp(await jpegWithGps(100, 100)).metadata();
    expect(meta.exif).toBeDefined();
  });

  it("converts to WebP, resizes, makes a thumbnail and strips all metadata", async () => {
    const out = await processPhoto(await jpegWithGps(3000, 4000));
    const large = await sharp(out.large).metadata();
    const thumb = await sharp(out.thumb).metadata();
    expect(large.format).toBe("webp");
    expect(large.width).toBe(LARGE_WIDTH);
    expect(large.height).toBe(Math.round((4000 * LARGE_WIDTH) / 3000));
    expect(out).toMatchObject({ width: large.width, height: large.height });
    expect(thumb.format).toBe("webp");
    expect(thumb.width).toBe(THUMB_WIDTH);
    for (const m of [large, thumb]) {
      expect(m.exif).toBeUndefined();
      expect(m.icc).toBeUndefined();
      expect(m.xmp).toBeUndefined();
    }
  });

  it("doesn't enlarge small photos", async () => {
    const out = await processPhoto(await jpegWithGps(500, 700));
    expect((await sharp(out.large).metadata()).width).toBe(500);
  });

  it("applies the EXIF orientation before stripping it", async () => {
    // Stored landscape 400x200 with orientation 6 (rotate 90°) → displayed portrait 200x400
    const rotated = await sharp({ create: { width: 400, height: 200, channels: 3, background: "#ccc" } })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const out = await processPhoto(rotated);
    expect(out).toMatchObject({ width: 200, height: 400 });
  });

  it("accepts PNG and WebP", async () => {
    const png = await sharp({ create: { width: 50, height: 50, channels: 3, background: "#fff" } }).png().toBuffer();
    const webp = await sharp({ create: { width: 50, height: 50, channels: 3, background: "#fff" } }).webp().toBuffer();
    await expect(processPhoto(png)).resolves.toBeDefined();
    await expect(processPhoto(webp)).resolves.toBeDefined();
  });

  it("rejects non-images, GIFs, empty and oversized files", async () => {
    await expect(processPhoto(Buffer.from("hello, not an image"))).rejects.toThrow(/supported image/);
    const gif = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#fff" } }).gif().toBuffer();
    await expect(processPhoto(gif)).rejects.toThrow(/JPEG, PNG or WebP/);
    await expect(processPhoto(Buffer.alloc(0))).rejects.toThrow(/empty/);
    await expect(processPhoto(Buffer.alloc(MAX_UPLOAD_BYTES + 1))).rejects.toThrow(/15 MB/);
  });

  it("QR codes are stored as lossless PNG without metadata", async () => {
    const out = await processQrImage(await jpegWithGps(2000, 2000));
    const m = await sharp(out).metadata();
    expect(m.format).toBe("png");
    expect(m.width).toBe(1000);
    expect(m.exif).toBeUndefined();
  });
});
