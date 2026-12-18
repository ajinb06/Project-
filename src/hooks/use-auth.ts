import { useCallback, useEffect, useState } from "react";
import { APP_CONFIG } from "@/config/env";
import {
  clearStoredAuthToken,
  fetchCurrentUser,
  getStoredAuthToken,
  initializeApiAuthProvider,
  loginWithPassword,
  normalizeApiError,
} from "@/services";
import type { ApiErrorShape, AuthUserProfile } from "@/types";

initializeApiAuthProvider();

export interface SocAuthState {
  user: AuthUserProfile | null;
  isAuthenticated: boolean;
  isAuthenticating: boolean;
  authError: ApiErrorShape | null;
  authRevision: number;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  clearAuthError: () => void;
}

export function useAuth(): SocAuthState {
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [authError, setAuthError] = useState<ApiErrorShape | null>(null);
  const [authRevision, setAuthRevision] = useState<number>(0);

  useEffect(() => {
    if (APP_CONFIG.isDemoMode) {
      return;
    }

    const token = getStoredAuthToken();
    if (!token) {
      return;
    }

    const controller = new AbortController();
    setIsAuthenticating(true);
    void fetchCurrentUser({ signal: controller.signal })
      .then((profile) => {
        if (!controller.signal.aborted) {
          setUser(profile);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          clearStoredAuthToken();
          setUser(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsAuthenticating(false);
        }
      });

    return () => controller.abort();
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const response = await loginWithPassword(username, password);
      setUser(response.user);
      setAuthRevision((prev) => prev + 1);
      return true;
    } catch (err) {
      setAuthError(normalizeApiError(err));
      return false;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const logout = useCallback(() => {
    clearStoredAuthToken();
    setUser(null);
    setAuthError(null);
    setAuthRevision((prev) => prev + 1);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  return {
    user,
    isAuthenticated: user !== null,
    isAuthenticating,
    authError,
    authRevision,
    login,
    logout,
    clearAuthError,
  };
}
