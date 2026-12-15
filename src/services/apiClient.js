import { supabase } from "../lib/supabase";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1"
).replace(/\/$/, "");

export async function apiRequest(path, options = {}) {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new ApiError("Unable to verify your Supabase session.", 401);

  const accessToken = data.session?.access_token;
  if (!accessToken) throw new ApiError("Sign in to continue.", 401);

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    let message = payload?.error || "The request could not be completed.";
    if (response.status === 401) message = "Your session has expired. Sign in again.";
    if (response.status === 403) message = payload?.error || "You do not have permission to perform this action.";
    if (response.status === 404) message = payload?.error || "The requested resource was not found.";
    if (response.status >= 500) message = payload?.error || "The server could not complete the request.";
    throw new ApiError(message, response.status);
  }

  return payload;
}
