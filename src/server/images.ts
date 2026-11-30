import { randomBytes } from "node:crypto";
import sharp, { type Metadata } from "sharp";
import { ApiError } from "@/server/http/errors";
import { storage } from "@/server/storage";

/**
 * Image pipeline for uploads:
 * - only JPEG, PNG, WebP (or AVIF) photos, max 15 MB, detected from the file content
 * - auto-rotated, then ALL metadata (EXIF, GPS location...) is stripped
 * - converted to WebP: large (max 1600px wide) + thumbnail (600px wide)
 */
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const LARGE_WIDTH = 1600;
export const THUMB_WIDTH = 600;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "heif"]);
const MAX_INPUT_PIXELS = 60_000_000; // ~60 megapixels

export type ProcessedPhoto = {
  large: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
};

function badImage(message: string): never {
  throw new ApiError(422, "VALIDATION_ERROR", message);
}

export function assertUploadSize(bytes: number) {
  if (bytes === 0) badImage("The file is empty");
  if (bytes > MAX_UPLOAD_BYTES) badImage("Photos must be 15 MB or smaller");
}

async function inspect(input: Buffer) {
  assertUploadSize(input.length);
  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    badImage("This file isn't a supported image. Please upload a JPEG, PNG or WebP photo.");
  }
  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) {
    badImage("Only JPEG, PNG or WebP photos are accepted");
  }
  return meta;
}

async function decodeFailed(meta: Metadata): Promise<never> {
  if (meta.format === "heif") {
    badImage(
      "iPhone HEIC photos aren't supported. On the iPhone, go to Settings › Camera › Formats and choose “Most Compatible”, or upload a JPEG.",
    );
  }
  badImage("This image could not be read. Please try another photo.");
}

export async function processPhoto(input: Buffer): Promise<ProcessedPhoto> {
  const meta = await inspect(input);
  try {
    // .rotate() applies the EXIF orientation; sharp drops all metadata unless asked to keep it.
    const base = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).rotate();
    const large = await base
      .clone()
      .resize({ width: LARGE_WIDTH, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    const thumb = await base
      .clone()
      .resize({ width: THUMB_WIDTH, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
    return { large: large.data, thumb, width: large.info.width, height: large.info.height };
  } catch (e) {
    if (e instanceof ApiError) throw e;
    return decodeFailed(meta);
  }
}

/** Payment QR code: kept sharp and lossless (PNG), max 1000px, metadata stripped. */
export async function processQrImage(input: Buffer): Promise<Buffer> {
  const meta = await inspect(input);
  try {
    return await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true })
      .png({ compressionLevel: 9 })
      .toBuffer();
  } catch (e) {
    if (e instanceof ApiError) throw e;
    return decodeFailed(meta);
  }
}

export const randomId = (bytes = 6) => randomBytes(bytes).toString("hex");

/** Processes and stores a product photo. Returns the stored keys and size. */
export async function storeProductPhoto(productId: string, input: Buffer) {
  const photo = await processPhoto(input);
  const id = randomId();
  const keyLarge = `products/${productId}/${id}-lg.webp`;
  const keyThumb = `products/${productId}/${id}-th.webp`;
  await storage().put(keyLarge, photo.large, "image/webp");
  await storage().put(keyThumb, photo.thumb, "image/webp");
  return { keyLarge, keyThumb, width: photo.width, height: photo.height };
}

export async function deleteStoredPhoto(img: { keyLarge: string; keyThumb: string }) {
  await Promise.all([storage().delete(img.keyLarge), storage().delete(img.keyThumb)]);
}

/** Reads the uploaded file from a multipart request (field name "file"). */
export async function readUploadedFile(req: Request): Promise<Buffer> {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    badImage("Send the photo as multipart/form-data in a field named “file”");
  }
  const file = form.get("file");
  if (!file || typeof file === "string") badImage("No file received");
  assertUploadSize(file.size);
  return Buffer.from(await file.arrayBuffer());
}
