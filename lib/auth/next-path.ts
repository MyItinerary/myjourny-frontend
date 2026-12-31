// Where to go after login: ?next=<path> (e.g. back to an experience a
// guest tried to book). Same-site paths only, so it can't bounce people
// to another site.
export function safeNextPath(next: string | null | undefined): string {
  // Browsers read "\" as "/", so "/\evil.com" is "//evil.com". Control
  // characters are stripped by URL parsing, so they can hide a second slash.
  if (!next || !next.startsWith("/") || /[\\\u0000-\u001f\u007f]/.test(next)) return "/";
  try {
    const url = new URL(next, "https://myjourny.invalid");
    if (url.origin !== "https://myjourny.invalid") return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}

export function nextPath() {
  return safeNextPath(new URLSearchParams(window.location.search).get("next"));
}
