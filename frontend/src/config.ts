const rawBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

export const API_BASE_URL =
  rawBaseUrl && rawBaseUrl.length > 0
    ? rawBaseUrl.replace(/\/$/, "")
    : "http://127.0.0.1:5001";

export const apiUrl = (path: string) => `${API_BASE_URL}${path}`;