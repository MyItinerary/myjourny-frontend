/**
 * Keeps search engines off the staging site.
 *
 * Staging is open to anyone with the link so testers can use it, which also
 * means a crawler can find it. Setting NEXT_PUBLIC_APP_ENV=staging on the
 * staging deployment makes every response carry `X-Robots-Tag: noindex`, so
 * the pages never show up in search results. Production leaves it unset and
 * sends nothing extra.
 */
export type ResponseHeaderRule = {
  source: string;
  headers: { key: string; value: string }[];
};

export function stagingHeaders(appEnv: string | undefined): ResponseHeaderRule[] {
  if ((appEnv ?? "").trim().toLowerCase() !== "staging") return [];
  return [
    {
      source: "/:path*",
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
    },
  ];
}
