import type { MessageDay, MessageDto, ThreadDto, ThreadItem } from "./booking-messages.types";

export const MESSAGE_MAX = 2000;

/** itin stores naive UTC times; read them as UTC. */
export const utc = (iso: string) => new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`);

/** ws(s):// for the API's http(s):// address. */
export function socketUrl(apiBase: string): string {
  const url = new URL("/ws/messages", apiBase);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "?";

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** "9:41 AM" today, "Yesterday", then "3 Dec". */
export function threadWhen(iso: string | null, now: Date): string {
  if (!iso) return "";
  const at = utc(iso);
  if (sameDay(at, now)) return at.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(at, yesterday)) return "Yesterday";
  return at.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function toThreadItem(thread: ThreadDto, now: Date): ThreadItem {
  return {
    bookingId: thread.booking_id,
    name: thread.other_name,
    initials: initialsOf(thread.other_name),
    avatarUrl: thread.other_avatar_url,
    experience: thread.experience_title,
    preview: thread.last_text ? `${thread.last_from_me ? "You: " : ""}${thread.last_text}` : "",
    when: threadWhen(thread.last_at, now),
    unread: thread.unread,
  };
}

/** The thread split into days ("Today", "Yesterday", "Wed, 3 December"),
 * oldest first, with "Seen" under the last of mine they've read. */
export function groupMessages(messages: MessageDto[], now: Date): MessageDay[] {
  const lastSeen = [...messages].reverse().find((m) => m.from_me && m.read_at)?.id;
  const days: MessageDay[] = [];
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  for (const message of messages) {
    const at = utc(message.sent_at);
    const label = sameDay(at, now)
      ? "Today"
      : sameDay(at, yesterday)
        ? "Yesterday"
        : at.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" });
    const item = {
      id: message.id,
      text: message.text,
      time: at.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true }),
      mine: message.from_me,
      seen: message.id === lastSeen,
    };
    const last = days[days.length - 1];
    if (last?.label === label) last.messages.push(item);
    else days.push({ label, messages: [item] });
  }
  return days;
}

/** "1,234 of 2,000 characters" once it's getting long; null before. */
export function charCount(text: string): string | null {
  return text.length < MESSAGE_MAX - 200
    ? null
    : `${text.length.toLocaleString("en-GB")} of ${MESSAGE_MAX.toLocaleString("en-GB")} characters`;
}
