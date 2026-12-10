import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const minuteNow = () => Math.floor(Date.now() / 60_000);

/** The time now in ms, to the minute, once on the client; null while rendering
 * on the server. */
export function useNow(): number | null {
  const minute = useSyncExternalStore(subscribe, minuteNow, () => null);
  return minute === null ? null : minute * 60_000;
}
