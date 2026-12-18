import { APP_CONFIG } from "@/config/env";
import type { ApiErrorShape } from "@/types";

export type QueryParamValue = string | number | boolean | null | undefined;

export interface ApiRequestOptions {
  params?: Record<string, QueryParamValue>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export type AuthTokenProvider = () => string | null | Promise<string | null>;

/**
 * Standardized error thrown by ApiClient on network, timeout, or HTTP failures.
 */
export class ApiClientError extends Error {
  readonly code: string;
  readonly status?: number;
  readonly details?: string;

  constructor(shape: ApiErrorShape) {
    super(shape.message);
    this.name = "ApiClientError";
    this.code = shape.code;
    this.status = shape.status;
    this.details = shape.details;
  }

  toShape(): ApiErrorShape {
    return {
      code: this.code,
      message: this.message,
      status: this.status,
      details: this.details,
    };
  }
}

export function normalizeApiError(error: unknown): ApiErrorShape {
  if (error instanceof ApiClientError) {
    return error.toShape();
  }
  if (error instanceof DOMException && error.name === "AbortError") {
    return {
      code: "REQUEST_ABORTED",
      message: "Telemetry request timed out or was cancelled.",
    };
  }
  if (error instanceof Error) {
    return {
      code: "UNEXPECTED_ERROR",
      message: error.message,
    };
  }
  return {
    code: "UNKNOWN_ERROR",
    message: "An unexpected error occurred while contacting the SOC API.",
  };
}

class ApiClient {
  private baseUrl: string;
  private defaultTimeoutMs: number;
  private authTokenProvider: AuthTokenProvider | null = null;

  constructor(baseUrl: string, defaultTimeoutMs: number) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.defaultTimeoutMs = defaultTimeoutMs;
  }

  setBaseUrl(nextBaseUrl: string): void {
    this.baseUrl = nextBaseUrl.replace(/\/+$/, "");
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  /**
   * Registers a callback for injecting Bearer tokens once Phase 2 auth is enabled.
   */
  setAuthTokenProvider(provider: AuthTokenProvider | null): void {
    this.authTokenProvider = provider;
  }

  private buildUrl(
    path: string,
    params?: Record<string, QueryParamValue>
  ): string {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${normalizedPath}`);

    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== "") {
          url.searchParams.set(key, String(value));
        }
      }
    }

    return url.toString();
  }

  private async buildHeaders(
    extraHeaders?: Record<string, string>,
    hasBody?: boolean
  ): Promise<Headers> {
    const headers = new Headers({
      Accept: "application/json",
    });

    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }

    if (this.authTokenProvider) {
      const token = await this.authTokenProvider();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }

    if (extraHeaders) {
      for (const [key, value] of Object.entries(extraHeaders)) {
        headers.set(key, value);
      }
    }

    return headers;
  }

  private async request<TResponse>(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    body?: unknown,
    options: ApiRequestOptions = {}
  ): Promise<TResponse> {
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;

    const abortHandler = () => controller.abort();
    if (options.signal) {
      if (options.signal.aborted) {
        controller.abort();
      } else {
        options.signal.addEventListener("abort", abortHandler, { once: true });
      }
    }

    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const hasBody = body !== undefined;
      const headers = await this.buildHeaders(options.headers, hasBody);
      const response = await fetch(this.buildUrl(path, options.params), {
        method,
        headers,
        body: hasBody ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      if (!response.ok) {
        let details: string | undefined;
        try {
          const errorJson = (await response.json()) as {
            detail?: string;
            message?: string;
          };
          details = errorJson.detail ?? errorJson.message;
        } catch {
          details = response.statusText || undefined;
        }

        throw new ApiClientError({
          code: `HTTP_${response.status}`,
          status: response.status,
          message: `API request failed (${response.status}) for ${path}`,
          details,
        });
      }

      if (response.status === 204) {
        return undefined as TResponse;
      }

      return (await response.json()) as TResponse;
    } catch (error) {
      if (error instanceof ApiClientError) {
        throw error;
      }
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new ApiClientError({
          code: "TIMEOUT_OR_ABORTED",
          message: `Request to ${path} timed out or was cancelled.`,
        });
      }
      throw new ApiClientError({
        code: "NETWORK_ERROR",
        message: `Unable to reach SOC backend at ${this.baseUrl}.`,
        details: error instanceof Error ? error.message : undefined,
      });
    } finally {
      window.clearTimeout(timeoutId);
      options.signal?.removeEventListener("abort", abortHandler);
    }
  }

  get<TResponse>(path: string, options?: ApiRequestOptions): Promise<TResponse> {
    return this.request<TResponse>("GET", path, undefined, options);
  }

  post<TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    options?: ApiRequestOptions
  ): Promise<TResponse> {
    return this.request<TResponse>("POST", path, body, options);
  }

  patch<TResponse, TBody = unknown>(
    path: string,
    body?: TBody,
    options?: ApiRequestOptions
  ): Promise<TResponse> {
    return this.request<TResponse>("PATCH", path, body, options);
  }

  delete<TResponse>(
    path: string,
    options?: ApiRequestOptions
  ): Promise<TResponse> {
    return this.request<TResponse>("DELETE", path, undefined, options);
  }
}

export const apiClient = new ApiClient(
  APP_CONFIG.apiBaseUrl,
  APP_CONFIG.apiTimeoutMs
);
