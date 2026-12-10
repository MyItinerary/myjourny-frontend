import type { HostNotificationDto } from "./host-notifications.types";

const hoursAgo = (now: Date, hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();

/** The design's sample host's notices, for the preview. */
export function sampleNotifications(now: Date): HostNotificationDto[] {
  return [
    {
      id: 3,
      title: "You've got a booking",
      body: "Chiamaka booked Lekki market walk for 2 guests on Sat, 12 December.",
      read_at: null,
      created_at: hoursAgo(now, 1),
      meta_info: { kind: "new_booking", link: "/host/dashboard/bookings" },
    },
    {
      id: 2,
      title: "New 5-star review",
      body: "Emeka reviewed Sunrise kayak on the lagoon.",
      read_at: null,
      created_at: hoursAgo(now, 20),
      meta_info: { kind: "new_review", link: "/host/dashboard/reviews" },
    },
    {
      id: 1,
      title: "₦34,000 is on its way",
      body: "Your payout for Lekki market walk is sent.",
      read_at: hoursAgo(now, 30),
      created_at: hoursAgo(now, 50),
      meta_info: { kind: "payout_sent", link: "/host/dashboard/earnings" },
    },
  ];
}
