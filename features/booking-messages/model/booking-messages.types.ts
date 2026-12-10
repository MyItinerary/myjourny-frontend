/** Which side of a booking the signed-in user is on. */
export type MessageRole = "host" | "guest";

/** itin's thread: one per booking that has messages. */
export type ThreadDto = {
  booking_id: string;
  experience_title: string;
  session_at: string | null;
  booking_status: string;
  other_name: string;
  other_avatar_url: string | null;
  last_text: string | null;
  last_at: string | null;
  last_from_me: boolean;
  unread: number;
  can_send: boolean;
};

export type ThreadPageDto = { items: ThreadDto[]; total: number; unread: number };

export type MessageDto = {
  id: number;
  booking_id: string;
  text: string;
  sent_at: string;
  read_at: string | null;
  from_me: boolean;
  is_system: boolean;
};

export type MessagesPageDto = { thread: ThreadDto; items: MessageDto[]; has_more: boolean };

/** What the messages socket says changed. */
export type MessageEvent =
  | { type: "ready" | "ping" }
  | { type: "message"; booking_id: string; message_id: number; sender_id: string }
  | { type: "read"; booking_id: string; reader_id: string };

/** A thread in a list. */
export type ThreadItem = {
  bookingId: string;
  name: string;
  initials: string;
  avatarUrl: string | null;
  experience: string;
  preview: string;
  when: string;
  unread: number;
};

/** A message in the open thread. */
export type MessageItem = {
  id: number;
  text: string;
  time: string;
  mine: boolean;
  /** "Seen" under the last of mine they've read. */
  seen: boolean;
};

export type MessageDay = { label: string; messages: MessageItem[] };
