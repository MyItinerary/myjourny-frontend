import type { GuideReview } from "./guide-reviews.types";

const at = (date: string) => `${date}T10:00:00`;

/** Reviews for the "Filled" preview, on the design's sample experiences. */
export const SAMPLE_REVIEWS: GuideReview[] = [
  {
    id: "r1",
    experience_id: "l1",
    experience_title: "Lagos Island Photowalk",
    author_name: "Ifeoma A.",
    rating: 5,
    comment: "Went in thinking I photograph badly. Left with eleven pictures I actually like and a sunburn.",
    created_at: at("2026-11-28"),
    reply: null,
  },
  {
    id: "r2",
    experience_id: "l1",
    experience_title: "Lagos Island Photowalk",
    author_name: "Kemi S.",
    rating: 4,
    comment: "Lovely walk. It ran ten minutes long and the last street was a lot of stairs, so say that up front.",
    created_at: at("2026-11-12"),
    reply: { text: "Thank you, Kemi. The listing now says there are stairs at the end.", replied_at: at("2026-11-13") },
  },
  {
    id: "r3",
    experience_id: "l5",
    experience_title: "Film Only Boat Morning",
    author_name: "Bisi L.",
    rating: 5,
    comment: "The film came back looking like another decade. Everyone on the boat went quiet in a good way.",
    created_at: at("2026-11-02"),
    reply: null,
  },
  {
    id: "r4",
    experience_id: "l6",
    experience_title: "Freedom Park Portraits",
    author_name: "Yemi B.",
    rating: 3,
    comment: "Nice photos, but we started 30 minutes late.",
    created_at: at("2026-10-20"),
    reply: { text: "Sorry about the wait, Yemi. The gate was locked that morning; I've sent you two extra edits.", replied_at: at("2026-10-21") },
  },
  {
    id: "r5",
    experience_id: "l3",
    experience_title: "Harmattan Portrait Session",
    author_name: "Zainab E.",
    rating: 5,
    comment: "Soft light, no fuss, and Tunde made my mother laugh in every frame.",
    created_at: at("2026-01-18"),
    reply: null,
  },
];
