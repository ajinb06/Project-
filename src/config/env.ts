import type { DataSourceMode } from "@/types";

export interface AppRuntimeConfig {
  apiBaseUrl: string;
  dataMode: DataSourceMode;
  apiTimeoutMs: number;
  isDemoMode: boolean;
}

const DEFAULT_API_BASE_URL = "http://localhost:8000/api/v1";
const DEFAULT_API_TIMEOUT_MS = 10000;

function parseDataMode(rawMode: string | undefined): DataSourceMode {
  if (rawMode?.trim().toLowerCase() === "api") {
    return "api";
  }
  return "demo";
}

function parseTimeoutMs(rawTimeout: string | undefined): number {
  if (!rawTimeout) {
    return DEFAULT_API_TIMEOUT_MS;
  }
  const parsed = Number.parseInt(rawTimeout, 10);
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_API_TIMEOUT_MS;
}

function normalizeBaseUrl(rawUrl: string | undefined): string {
  const candidate = rawUrl?.trim();
  if (!candidate) {
    return DEFAULT_API_BASE_URL;
  }
  return candidate.replace(/\/+$/, "");
}

const dataMode = parseDataMode(import.meta.env.VITE_DATA_MODE);

export const APP_CONFIG: AppRuntimeConfig = {
  apiBaseUrl: normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL),
  dataMode,
  apiTimeoutMs: parseTimeoutMs(import.meta.env.VITE_API_TIMEOUT_MS),
  isDemoMode: dataMode === "demo",
};
