export function apiUrl(path: string) {
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function authHeaders(options: { admin?: boolean } = {}) {
  const headers: Record<string, string> = {};

  if (typeof window === "undefined") {
    return headers;
  }

  const token = window.localStorage.getItem("plagiarismAccessToken");
  const adminKey = window.localStorage.getItem("plagiarismAdminKey");

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (options.admin && adminKey) {
    headers["X-Admin-Key"] = adminKey;
  }

  return headers;
}

export function storeAuthValues(accessToken: string, adminKey: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem("plagiarismAccessToken", accessToken.trim());
  window.localStorage.setItem("plagiarismAdminKey", adminKey.trim());
}

export function readAuthValues() {
  if (typeof window === "undefined") {
    return { accessToken: "", adminKey: "" };
  }
  return {
    accessToken: window.localStorage.getItem("plagiarismAccessToken") || "",
    adminKey: window.localStorage.getItem("plagiarismAdminKey") || ""
  };
}
