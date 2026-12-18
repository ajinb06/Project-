import { APP_CONFIG } from "@/config/env";
import type { AuthTokenResponse, AuthUserProfile } from "@/types";
import { apiClient, type ApiRequestOptions } from "./api-client";

const TOKEN_STORAGE_KEY = "resilinet_soc_access_token";

export function getStoredAuthToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string): void {
  try {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota/privacy mode errors gracefully
  }
}

export function clearStoredAuthToken(): void {
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage access errors gracefully
  }
}

/**
 * Registers the active session token provider on apiClient so all
 * authenticated requests include `Authorization: Bearer <token>`.
 */
export function initializeApiAuthProvider(): void {
  apiClient.setAuthTokenProvider(() => getStoredAuthToken());
}

export async function loginWithPassword(
  username: string,
  password: string
): Promise<AuthTokenResponse> {
  if (APP_CONFIG.isDemoMode) {
    throw new Error(
      "Authentication is only active when VITE_DATA_MODE=api."
    );
  }
  const response = await apiClient.post<
    AuthTokenResponse,
    { username: string; password: string }
  >("/auth/login", { username, password });
  setStoredAuthToken(response.accessToken);
  return response;
}

export async function fetchCurrentUser(
  options?: Pick<ApiRequestOptions, "signal">
): Promise<AuthUserProfile> {
  return apiClient.get<AuthUserProfile>("/auth/me", {
    signal: options?.signal,
  });
}
