import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type SocketLike, useMessagesSocket } from "./messages-socket";

const tokens = vi.hoisted(() => ({ accessToken: "access-1" as string | null }));
vi.mock("@/lib/auth/session-store", () => ({ getTokens: () => tokens }));
const api = vi.hoisted(() => ({ get: vi.fn(() => Promise.resolve({})) }));
vi.mock("@/lib/api-client", () => ({ apiClient: { defaults: { baseURL: "https://api.example.com" }, get: api.get } }));

class FakeSocket implements SocketLike {
  sent: string[] = [];
  closed = false;
  onopen: SocketLike["onopen"] = null;
  onmessage: SocketLike["onmessage"] = null;
  onclose: SocketLike["onclose"] = null;
  constructor(public url: string) {}
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.closed = true;
  }
  say(event: object) {
    this.onmessage?.({ data: JSON.stringify(event) });
  }
}

let sockets: FakeSocket[] = [];
const open = (url: string) => {
  const socket = new FakeSocket(url);
  sockets.push(socket);
  return socket;
};

function setup(enabled = true) {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries").mockResolvedValue();
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const hook = renderHook(({ on }) => useMessagesSocket(on, open), { wrapper, initialProps: { on: enabled } });
  const keys = () => invalidate.mock.calls.map(([filters]) => filters?.queryKey);
  return { hook, keys, invalidate };
}

beforeEach(() => {
  vi.useFakeTimers();
  sockets = [];
  tokens.accessToken = "access-1";
  api.get.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("useMessagesSocket", () => {
  it("signs in with its first frame, then refetches what an event touched", () => {
    const { keys } = setup();
    const socket = sockets[0]!;
    expect(socket.url).toBe("wss://api.example.com/ws/messages");

    act(() => socket.onopen?.(new Event("open")));
    expect(JSON.parse(socket.sent[0]!)).toEqual({ type: "auth", token: "access-1" });

    act(() => socket.say({ type: "ready" }));
    expect(keys()).toEqual([]);
    act(() => socket.say({ type: "message", booking_id: "b1", message_id: 3, sender_id: "u" }));
    expect(keys()).toEqual([["messages", "threads"], ["messages", "thread", "b1"]]);
  });

  it("ignores pings and garbage", () => {
    const { keys } = setup();
    act(() => {
      sockets[0]!.say({ type: "ping" });
      sockets[0]!.onmessage?.({ data: "not json" });
    });
    expect(keys()).toEqual([]);
  });

  it("reconnects with backoff and catches up once it's back", () => {
    const { keys } = setup();
    act(() => sockets[0]!.onclose?.({ code: 1006 }));
    expect(sockets).toHaveLength(1);
    act(() => vi.advanceTimersByTime(1000));
    expect(sockets).toHaveLength(2);

    act(() => sockets[1]!.say({ type: "ready" }));
    expect(keys()).toEqual([["messages", "threads"], ["messages"]]);
  });

  it("refreshes an expired token before trying again", () => {
    setup();
    act(() => sockets[0]!.onclose?.({ code: 4401 }));
    expect(api.get).toHaveBeenCalledWith("/auth/me");
  });

  it("stays shut when off or signed out, and closes on unmount", () => {
    setup(false);
    expect(sockets).toHaveLength(0);

    tokens.accessToken = null;
    setup();
    expect(sockets).toHaveLength(0);

    tokens.accessToken = "access-1";
    const { hook } = setup();
    hook.unmount();
    expect(sockets[0]!.closed).toBe(true);
    act(() => sockets[0]!.onclose?.({ code: 1000 }));
    act(() => vi.advanceTimersByTime(60_000));
    expect(sockets).toHaveLength(1);
  });
});
