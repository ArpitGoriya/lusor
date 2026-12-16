import { createHash } from "node:crypto";
import type { JevImage } from "@lusor/local/checker";

const SHOT_MAX = { maxWidth: 590, maxHeight: 1280, maxBytes: 2_000_000 } as const;
const RESIZE_CACHE_MAX = 8;

export function pngSize(b: Buffer): { width: number; height: number } | null {
  if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47 || b.toString("latin1", 12, 16) !== "IHDR") return null;
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

type Photon = typeof import("@silvia-odwyer/photon-node");
let photonModule: Promise<Photon> | null = null;

async function fitJpeg(bytes: Buffer): Promise<JevImage | null> {
  const photon = await (photonModule ??= import("@silvia-odwyer/photon-node"));
  const img = photon.PhotonImage.new_from_byteslice(bytes);
  try {
    const k = Math.min(SHOT_MAX.maxWidth / img.get_width(), SHOT_MAX.maxHeight / img.get_height(), 1);
    const small = photon.resize(img, Math.max(1, Math.round(img.get_width() * k)), Math.max(1, Math.round(img.get_height() * k)), photon.SamplingFilter.Triangle);
    try {
      const jpeg = small.get_bytes_jpeg(85);
      return jpeg.length <= SHOT_MAX.maxBytes ? { data: Buffer.from(jpeg).toString("base64"), mimeType: "image/jpeg" } : null;
    } finally { small.free(); }
  } finally { img.free(); }
}

export function createLruResizer(
  resize: (bytes: Buffer) => Promise<JevImage | null>,
  maxEntries = RESIZE_CACHE_MAX,
): (bytes: Buffer) => Promise<JevImage | null> {
  const cache = new Map<string, JevImage>();
  return async (bytes: Buffer): Promise<JevImage | null> => {
    const key = createHash("sha256").update(bytes).digest("base64");
    const cached = cache.get(key);
    if (cached) {
      cache.delete(key);
      cache.set(key, cached);
      return { data: cached.data, mimeType: cached.mimeType };
    }
    const small = await resize(bytes).catch(() => null);
    if (!small) return null;
    const stored: JevImage = { data: small.data, mimeType: small.mimeType };
    if (maxEntries > 0) {
      cache.delete(key);
      cache.set(key, stored);
      while (cache.size > maxEntries) {
        const oldest = cache.keys().next().value;
        if (oldest === undefined) break;
        cache.delete(oldest);
      }
    }
    return { data: stored.data, mimeType: stored.mimeType };
  };
}

const cachedFitJpeg = createLruResizer(fitJpeg, RESIZE_CACHE_MAX);

export async function mapShotImage(bytes: Buffer, resize: (bytes: Buffer) => Promise<JevImage | null> = fitJpeg): Promise<JevImage | null> {
  const s = pngSize(bytes);
  if (s && bytes.length <= SHOT_MAX.maxBytes && s.width <= SHOT_MAX.maxWidth && s.height <= SHOT_MAX.maxHeight) {
    return { data: bytes.toString("base64"), mimeType: "image/png" };
  }
  const small = resize === fitJpeg ? await cachedFitJpeg(bytes) : await resize(bytes).catch(() => null);
  return small ? { data: small.data, mimeType: small.mimeType } : null;
}
