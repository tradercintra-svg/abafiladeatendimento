export const DOC_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
];
export const MAX_DOC_BYTES = 10 * 1024 * 1024;

export function docExt(type: string) {
  return type === "application/pdf" ? "pdf" : (type.split("/")[1] ?? "jpg");
}
