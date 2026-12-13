// Where to go after login: ?next=<path> (e.g. back to an experience a
// guest tried to book). Same-site paths only, so it can't bounce people
// to another site.
export function nextPath() {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}
