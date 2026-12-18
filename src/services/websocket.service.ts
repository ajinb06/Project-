import { APP_CONFIG } from "@/config/env";

export interface TelemetrySocketMessage {
  type: string;
  payload: Record<string, unknown>;
}

export function buildTelemetryWebSocketUrl(token: string): string {
  const base = APP_CONFIG.apiBaseUrl.replace(/^http/, "ws");
  return `${base}/ws/telemetry?token=${encodeURIComponent(token)}`;
}

export function connectTelemetryWebSocket(
  token: string,
  onMessage: (message: TelemetrySocketMessage) => void
): () => void {
  const socket = new WebSocket(buildTelemetryWebSocketUrl(token));

  socket.addEventListener("message", (event) => {
    try {
      const parsed = JSON.parse(String(event.data)) as TelemetrySocketMessage;
      if (parsed && typeof parsed.type === "string") {
        onMessage(parsed);
      }
    } catch {
      // Ignore malformed WebSocket frames
    }
  });

  return () => {
    if (
      socket.readyState === WebSocket.OPEN ||
      socket.readyState === WebSocket.CONNECTING
    ) {
      socket.close();
    }
  };
}
