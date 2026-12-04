import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { apiClient } from "@/lib/api-client";
import { getTokens } from "@/lib/auth/session-store";

import { MESSAGES_KEY, threadKey } from "./booking-messages-api";
import type { MessageEvent } from "./booking-messages.types";
import { socketUrl } from "./booking-messages";

const UNAUTHORISED = 4401;
const MAX_WAIT_MS = 30_000;

export type SocketLike = Pick<WebSocket, "send" | "close"> & {
  onopen: ((event: Event) => void) | null;
  onmessage: ((event: { data: string }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
};

/** Keeps a socket open to itin while `enabled`, and refetches whichever thread
 * or list a message or read receipt touched. Reconnects with backoff and
 * refetches everything when it comes back, so nothing sent while it was
 * down is missed. */
const openSocket = (url: string): SocketLike => new WebSocket(url) as unknown as SocketLike;

export function useMessagesSocket(enabled: boolean, open: (url: string) => SocketLike = openSocket) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    let socket: SocketLike | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let stopped = false;

    const refetch = (bookingId?: string) => {
      void queryClient.invalidateQueries({ queryKey: [...MESSAGES_KEY, "threads"] });
      void queryClient.invalidateQueries({ queryKey: bookingId ? threadKey(bookingId) : MESSAGES_KEY });
    };

    const connect = () => {
      const token = getTokens().accessToken;
      if (!token || stopped) return;
      socket = open(socketUrl(apiClient.defaults.baseURL ?? window.location.origin));
      socket.onopen = () => socket?.send(JSON.stringify({ type: "auth", token }));
      socket.onmessage = ({ data }) => {
        let event: MessageEvent;
        try {
          event = JSON.parse(data) as MessageEvent;
        } catch {
          return;
        }
        if (event.type === "ready") {
          // Back after a gap: catch up on anything sent meanwhile.
          if (attempt > 0) refetch();
          attempt = 0;
        } else if (event.type === "message" || event.type === "read") {
          refetch(event.booking_id);
        }
      };
      socket.onclose = ({ code }) => {
        socket = null;
        if (stopped) return;
        attempt += 1;
        const wait = Math.min(1000 * 2 ** (attempt - 1), MAX_WAIT_MS);
        // An expired token: any API call refreshes it, then try again.
        if (code === UNAUTHORISED) void apiClient.get("/auth/me").catch(() => undefined);
        timer = setTimeout(connect, wait);
      };
    };

    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      socket?.close();
    };
  }, [enabled, open, queryClient]);
}
