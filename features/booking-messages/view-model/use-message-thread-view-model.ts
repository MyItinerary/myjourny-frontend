import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { charCount, groupMessages, MESSAGE_MAX } from "../model/booking-messages";
import type { MessageDay } from "../model/booking-messages.types";
import { allMessages, useBookingMessages, useMarkThreadRead, useSendMessage } from "../model/booking-messages-api";

export type MessageThreadViewModel = {
  loading: boolean;
  failed: boolean;
  days: MessageDay[];
  empty: boolean;
  hasOlder: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  draft: string;
  onDraftChange: (text: string) => void;
  count: string | null;
  maxLength: number;
  canSend: boolean;
  /** Why the thread can't be written, when it can't. */
  closedNote: string | null;
  sending: boolean;
  onSend: () => void;
};

/** One booking's thread: the messages, the reply box, and marking the other
 * person's messages read while it's open. */
export function useMessageThreadViewModel(bookingId: string | null, enabled = true): MessageThreadViewModel {
  const query = useBookingMessages(bookingId, enabled);
  const send = useSendMessage(bookingId ?? "");
  const markRead = useMarkThreadRead(bookingId ?? "");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const draft = bookingId ? (drafts[bookingId] ?? "") : "";

  const messages = useMemo(() => allMessages(query.data), [query.data]);
  const days = useMemo(() => groupMessages(messages, new Date()), [messages]);
  const thread = query.data?.pages[0]?.thread;
  const unread = thread?.unread ?? 0;

  // Keyed on their newest message too: after a mark-read the cached `unread`
  // can stay the same while a new message arrives, and it still needs reading.
  const newestTheirs = messages.reduce((top, m) => (!m.from_me && m.id > top ? m.id : top), 0);
  const { mutate: read } = markRead;
  useEffect(() => {
    if (enabled && bookingId && unread > 0) read();
  }, [enabled, bookingId, unread, newestTheirs, read]);

  const setDraft = (text: string) => {
    if (bookingId) setDrafts((all) => ({ ...all, [bookingId]: text.slice(0, MESSAGE_MAX) }));
  };

  const canSend = !!thread?.can_send;
  const onSend = () => {
    const text = draft.trim();
    if (!text || !canSend || send.isPending) return;
    send.mutate(text, {
      onSuccess: () => setDraft(""),
      onError: () => toast.error("Your message didn't send. Try again."),
    });
  };

  return {
    loading: enabled && !!bookingId && query.isPending,
    failed: query.isError,
    days,
    empty: !query.isPending && messages.length === 0,
    hasOlder: !!query.hasNextPage,
    loadingOlder: query.isFetchingNextPage,
    onLoadOlder: () => void query.fetchNextPage(),
    draft,
    onDraftChange: setDraft,
    count: charCount(draft),
    maxLength: MESSAGE_MAX,
    canSend,
    closedNote: thread && !canSend ? "Messages are closed for this booking." : null,
    sending: send.isPending,
    onSend,
  };
}
