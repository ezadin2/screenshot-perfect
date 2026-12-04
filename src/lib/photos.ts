export const MIN_LISTING_PHOTOS = 1;
export const MAX_PHOTOS = 6;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

/** Validates an image file's MIME type (disallowing SVG) and file size before processing. */
export function validatePhotoFile(file: File, lang: "en" | "am" = "en"): string | null {
  const mime = (file.type || "").toLowerCase();
  const isAllowed =
    ALLOWED_IMAGE_MIME_TYPES.has(mime) ||
    (mime.startsWith("image/") && mime !== "image/svg+xml");

  if (!isAllowed) {
    return lang === "am"
      ? `${file.name} ተቀባይነት ያለው የምስል ፋይል አይደለም (JPG፣ PNG ወይም WebP ይጠቀሙ)።`
      : `${file.name} is not a supported image (use JPG, PNG, or WebP).`;
  }
  if (file.size <= 0) {
    return lang === "am" ? `${file.name} ባዶ ፋይል ነው።` : `${file.name} is an empty file.`;
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return lang === "am"
      ? `${file.name} ከ 10 ሜባ ይበልጣል። እባክዎ ትንሽ ምስል ይምረጡ።`
      : `${file.name} exceeds 10 MB. Please choose a smaller image.`;
  }
  return null;
}

/** Shrinks an uploaded photo to a compact JPEG data URL so it can be saved with the listing. */
export async function compressPhoto(file: File, max = 1000, quality = 0.72, lang: "en" | "am" = "en"): Promise<string> {
  const err = validatePhotoFile(file, lang);
  if (err) throw new Error(err);
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}
