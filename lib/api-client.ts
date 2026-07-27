export function apiUrl(path: string) {
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

const ADMIN_KEY_STORAGE = "plagiarismAdminKey";

export function setAdminApiKey(value: string) {
  if (typeof window === "undefined") return;
  const key = value.trim();
  if (key) {
    sessionStorage.setItem(ADMIN_KEY_STORAGE, key);
  } else {
    sessionStorage.removeItem(ADMIN_KEY_STORAGE);
  }
}

export function getAdminApiKey() {
  if (typeof window === "undefined") return "";
  return sessionStorage.getItem(ADMIN_KEY_STORAGE) || "";
}

export function authHeaders(options: { admin?: boolean } = {}): Record<string, string> {
  if (!options.admin) return {};
  const adminKey = getAdminApiKey();
  return adminKey ? { "X-Admin-Key": adminKey } : {};
}

function detailMessage(detail: unknown): string | null {
  if (typeof detail === "string" && detail.trim()) return detail;
  if (!Array.isArray(detail)) return null;

  const messages = detail
    .map((item) => {
      if (!item || typeof item !== "object" || !("msg" in item)) return null;
      const message = (item as { msg?: unknown }).msg;
      return typeof message === "string" ? message : null;
    })
    .filter((message): message is string => Boolean(message));

  return messages.length ? messages.join(" ") : null;
}

export function apiErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;

  const data = payload as { detail?: unknown; error?: unknown; message?: unknown };
  return (
    detailMessage(data.detail) ||
    detailMessage(data.error) ||
    detailMessage(data.message) ||
    fallback
  );
}
