export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
export const ACCEPTED_EXTENSIONS = [".txt", ".pdf", ".docx"];

export function getExtension(filename: string) {
  const index = filename.lastIndexOf(".");
  return index === -1 ? "" : filename.slice(index).toLowerCase();
}

export function validateUpload(filename: string, size: number) {
  const extension = getExtension(filename);
  if (!ACCEPTED_EXTENSIONS.includes(extension)) {
    return `Unsupported file type. Accepted formats: ${ACCEPTED_EXTENSIONS.join(", ")}`;
  }
  if (size <= 0) {
    return "The uploaded file is empty.";
  }
  if (size > MAX_UPLOAD_BYTES) {
    return "File is too large. Maximum upload size is 12 MB.";
  }
  return null;
}

export function sanitizeFilename(filename: string) {
  const cleaned = filename.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_");
  return cleaned || "document.txt";
}
