import type { Page, WebSocketRoute } from "@playwright/test";

import { E2E_API_URL } from "../playwright.config";
import { expect, mockApi, test } from "./fixtures";

const BOOKING_ID = "77777777-7777-4777-8777-777777777777";
const THREAD = {
  booking_id: BOOKING_ID,
  experience_title: "Lagoon kayak and breakfast",
  session_at: "2030-06-01T08:00:00",
  booking_status: "confirmed",
  other_name: "Chiamaka Obi",
  other_avatar_url: null,
  last_text: "Is there parking near the jetty?",
  last_at: "2030-05-20T09:00:00",
  last_from_me: false,
  unread: 1,
  can_send: true,
};
const GUEST_MESSAGE = {
  id: 1,
  booking_id: BOOKING_ID,
  text: "Is there parking near the jetty?",
  sent_at: "2030-05-20T09:00:00",
  read_at: null,
  from_me: false,
  is_system: false,
};

async function signIn(page: Page, user: { id: string; email: string; fullName: string }) {
  await page.addInitScript((u) => {
    window.localStorage.setItem("myjourny:auth", JSON.stringify({ accessToken: "e2e-access", refreshToken: "e2e-refresh", user: { ...u, avatarUrl: null } }));
  }, user);
}

/** Stands in for itin's messages socket; returns a way to push events. */
async function liveSocket(page: Page) {
  let socket: WebSocketRoute | null = null;
  let authed: unknown = null;
  await page.routeWebSocket(`${E2E_API_URL.replace("http", "ws")}/ws/messages`, (ws) => {
    socket = ws;
    ws.onMessage((frame) => {
      authed = JSON.parse(String(frame));
      ws.send(JSON.stringify({ type: "ready" }));
    });
  });
  return {
    authed: () => authed,
    push: (event: object) => socket?.send(JSON.stringify(event)),
  };
}

test.describe("booking messages", () => {
  test("a host reads a guest's question and replies from the inbox", async ({ page }) => {
    await signIn(page, { id: "guide-1", email: "tunde@example.com", fullName: "Tunde Bakare" });
    const messages = [GUEST_MESSAGE];
    let sent: unknown = null;
    let read = false;
    const routes: Parameters<typeof mockApi>[1] = {
      "GET /auth/me": (r) =>
        r.fulfill({ json: { id: "guide-1", email: "tunde@example.com", full_name: "Tunde Bakare", signup_type: "guide", guide_status: "approved" } }),
      "GET /messages/threads": (r) => r.fulfill({ json: { items: [{ ...THREAD, unread: read ? 0 : 1 }], total: 1, unread: read ? 0 : 1 } }),
      [`GET /bookings/${BOOKING_ID}/messages`]: (r) =>
        r.fulfill({ json: { thread: { ...THREAD, unread: read ? 0 : 1 }, items: messages, has_more: false } }),
      [`POST /bookings/${BOOKING_ID}/messages/read`]: (r) => {
        read = true;
        return r.fulfill({ json: { read: 1 } });
      },
      [`POST /bookings/${BOOKING_ID}/messages`]: async (r) => {
        sent = r.request().postDataJSON();
        const reply = { id: 2, booking_id: BOOKING_ID, text: "Yes, right by the gate.", sent_at: new Date().toISOString(), read_at: null, from_me: true, is_system: false };
        messages.push(reply);
        return r.fulfill({ status: 201, json: reply });
      },
    };
    await mockApi(page, routes);
    const live = await liveSocket(page);

    await page.goto("/host/dashboard/messages");
    const messagesLink = page.getByRole("link", { name: /Messages/ });
    await expect(messagesLink).toContainText("1");

    await page.getByRole("button", { name: /Chiamaka Obi/ }).click();
    await expect(page).toHaveURL(new RegExp(`/host/dashboard/messages\\?booking=${BOOKING_ID}`));
    const conversation = page.getByRole("region", { name: "Conversation with Chiamaka Obi" });
    await expect(conversation).toContainText("Is there parking near the jetty?");
    await expect.poll(() => read).toBe(true);

    await conversation.getByLabel("Message").fill("Yes, right by the gate.");
    await conversation.getByLabel("Message").press("Enter");
    await expect(conversation).toContainText("Yes, right by the gate.");
    expect(sent).toEqual({ text: "Yes, right by the gate." });
    await expect(conversation.getByLabel("Message")).toHaveValue("");

    // The guest writes again: the socket says so and the thread refetches.
    await expect.poll(() => live.authed()).toEqual({ type: "auth", token: "e2e-access" });
    messages.push({ ...GUEST_MESSAGE, id: 3, text: "Perfect, see you Saturday!", sent_at: new Date().toISOString() });
    live.push({ type: "message", booking_id: BOOKING_ID, message_id: 3, sender_id: "user-1" });
    await expect(conversation).toContainText("Perfect, see you Saturday!");
  });

  test("a traveller messages their host from the booking page", async ({ page }) => {
    await signIn(page, { id: "user-1", email: "chiamaka@example.com", fullName: "Chiamaka Obi" });
    const messages: object[] = [];
    await mockApi(page, {
      [`GET /bookings/${BOOKING_ID}`]: (r) =>
        r.fulfill({
          json: {
            id: BOOKING_ID,
            user_id: "user-1",
            guide_id: "guide-1",
            experience_id: "exp-1",
            status: "confirmed",
            payment_status: "paid",
            payout_status: "pending",
            requested_datetime: "2030-06-01T08:00:00",
            session_timezone: "Africa/Lagos",
            party_size: 2,
            price_total: "15000.00",
            currency: "NGN",
            line_items: [],
            created_at: "2030-05-01T10:00:00",
            updated_at: "2030-05-01T10:00:00",
          },
        }),
      [`GET /bookings/${BOOKING_ID}/cancellation`]: (r) => r.fulfill({ json: null }),
      "GET /experiences/exp-1": (r) =>
        r.fulfill({ json: { id: "exp-1", title: "Lagoon kayak and breakfast", status: "ACTIVE", host: { id: "guide-1", display_name: "Tunde Bakare" } } }),
      [`GET /bookings/${BOOKING_ID}/messages`]: (r) =>
        r.fulfill({ json: { thread: { ...THREAD, other_name: "Tunde Bakare", unread: 0 }, items: messages, has_more: false } }),
      [`POST /bookings/${BOOKING_ID}/messages`]: (r) => {
        const message = { id: 9, booking_id: BOOKING_ID, text: r.request().postDataJSON().text, sent_at: new Date().toISOString(), read_at: null, from_me: true, is_system: false };
        messages.push(message);
        return r.fulfill({ status: 201, json: message });
      },
    });

    await page.goto(`/bookings/${BOOKING_ID}#messages`);
    const section = page.locator("#messages");
    await expect(section.getByRole("heading", { name: "Messages" })).toBeVisible();
    await expect(section).toContainText("Ask Tunde Bakare anything about the day");
    await expect(section).toContainText("No messages yet. Say hello.");

    await section.getByLabel("Message").fill("We're running 10 minutes late.");
    await section.getByRole("button", { name: "Send" }).click();
    await expect(section).toContainText("We're running 10 minutes late.");
  });
});
